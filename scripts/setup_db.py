#!/usr/bin/env python3
"""
Database setup script for Tracklyn Occupancy System
Uses psycopg2 to connect directly to PostgreSQL
"""

import os
import sys

try:
    import psycopg2
    from psycopg2 import sql
except ImportError:
    print("[v0] ERROR: psycopg2 not installed. Installing...")
    os.system('pip install psycopg2-binary')
    import psycopg2
    from psycopg2 import sql

def setup_database():
    """Set up database schema"""
    
    postgres_url = os.getenv('POSTGRES_URL_NON_POOLING') or os.getenv('POSTGRES_URL')
    
    if not postgres_url:
        print("[v0] ERROR: POSTGRES_URL environment variable not set")
        return False
    
    print(f"[v0] Connecting to PostgreSQL database...")
    
    try:
        # Parse URL to handle special characters
        from urllib.parse import urlparse, parse_qs
        parsed = urlparse(postgres_url)
        
        # Connect to database with explicit parameters to avoid URL parsing issues
        conn = psycopg2.connect(
            host=parsed.hostname,
            port=parsed.port or 5432,
            user=parsed.username,
            password=parsed.password,
            database=parsed.path.lstrip('/').split('?')[0],
            sslmode='require'
        )
        cur = conn.cursor()
        print("[v0] Connected successfully!")
        
        # Create profiles table
        print("[v0] Creating profiles table...")
        cur.execute('''
            CREATE TABLE IF NOT EXISTS public.profiles (
                id UUID PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
                checked_in BOOLEAN NOT NULL DEFAULT FALSE,
                check_in_time TIMESTAMPTZ,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
        ''')
        print("[v0] ✓ Profiles table created")
        
        # Create occupancy table
        print("[v0] Creating occupancy table...")
        cur.execute('''
            CREATE TABLE IF NOT EXISTS public.occupancy (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                total_seats INTEGER NOT NULL DEFAULT 30,
                occupied_seats INTEGER NOT NULL DEFAULT 0,
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
        ''')
        print("[v0] ✓ Occupancy table created")
        
        # Enable RLS
        print("[v0] Enabling Row Level Security...")
        cur.execute('ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;')
        cur.execute('ALTER TABLE public.occupancy ENABLE ROW LEVEL SECURITY;')
        print("[v0] ✓ RLS enabled")
        
        # Drop existing policies
        print("[v0] Setting up RLS policies...")
        policies_to_drop = [
            ('public.profiles', 'users_can_view_own_profile'),
            ('public.profiles', 'users_can_update_own_profile'),
            ('public.profiles', 'allow_profile_creation'),
            ('public.profiles', 'admin_can_view_all'),
            ('public.occupancy', 'authenticated_can_view_occupancy'),
            ('public.occupancy', 'authenticated_can_update_occupancy'),
            ('public.occupancy', 'admin_can_insert_occupancy'),
            ('public.occupancy', 'admin_can_update_occupancy'),
        ]
        
        for table, policy_name in policies_to_drop:
            try:
                cur.execute(sql.SQL('DROP POLICY IF EXISTS {} ON {}').format(
                    sql.Identifier(policy_name),
                    sql.Identifier(table)
                ))
            except Exception as e:
                print(f"[v0] Note: Could not drop policy {policy_name}: {e}")
        
        # Create profile policies
        cur.execute('''
            CREATE POLICY "users_can_view_own_profile" ON public.profiles
            FOR SELECT USING (auth.uid() = id);
        ''')
        
        cur.execute('''
            CREATE POLICY "users_can_update_own_profile" ON public.profiles
            FOR UPDATE USING (auth.uid() = id);
        ''')
        
        cur.execute('''
            CREATE POLICY "allow_profile_creation" ON public.profiles
            FOR INSERT WITH CHECK (auth.uid() = id);
        ''')
        
        cur.execute('''
            CREATE POLICY "admin_can_view_all" ON public.profiles
            FOR SELECT USING (
                EXISTS (
                    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
                )
            );
        ''')
        
        # Create occupancy policies
        cur.execute('''
            CREATE POLICY "authenticated_can_view_occupancy" ON public.occupancy
            FOR SELECT USING (auth.uid() IS NOT NULL);
        ''')
        
        cur.execute('''
            CREATE POLICY "authenticated_can_update_occupancy" ON public.occupancy
            FOR UPDATE USING (auth.uid() IS NOT NULL);
        ''')
        
        cur.execute('''
            CREATE POLICY "admin_can_insert_occupancy" ON public.occupancy
            FOR INSERT WITH CHECK (
                EXISTS (
                    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
                )
            );
        ''')
        
        print("[v0] ✓ RLS policies created")
        
        # Insert initial occupancy record
        print("[v0] Inserting initial occupancy record...")
        cur.execute('''
            INSERT INTO public.occupancy (total_seats, occupied_seats) 
            VALUES (30, 0)
            ON CONFLICT DO NOTHING;
        ''')
        print("[v0] ✓ Initial occupancy record inserted")
        
        # Create function for auto-profile creation
        print("[v0] Creating trigger function...")
        cur.execute('''
            CREATE OR REPLACE FUNCTION public.handle_new_user()
            RETURNS TRIGGER
            LANGUAGE plpgsql
            SECURITY DEFINER
            SET search_path = public
            AS $$
            BEGIN
                INSERT INTO public.profiles (id, name, email, role, checked_in)
                VALUES (
                    NEW.id,
                    COALESCE(NEW.raw_user_meta_data ->> 'name', 'User'),
                    NEW.email,
                    COALESCE(NEW.raw_user_meta_data ->> 'role', 'user'),
                    FALSE
                )
                ON CONFLICT (id) DO NOTHING;
                RETURN NEW;
            END;
            $$;
        ''')
        print("[v0] ✓ Trigger function created")
        
        # Create trigger
        print("[v0] Creating trigger...")
        try:
            cur.execute('DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;')
        except:
            pass
        
        cur.execute('''
            CREATE TRIGGER on_auth_user_created
            AFTER INSERT ON auth.users
            FOR EACH ROW
            EXECUTE FUNCTION public.handle_new_user();
        ''')
        print("[v0] ✓ Trigger created")
        
        # Commit changes
        conn.commit()
        cur.close()
        conn.close()
        
        print("[v0] ✓✓✓ Database setup completed successfully! ✓✓✓")
        return True
        
    except Exception as e:
        print(f"[v0] ERROR: Database setup failed: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == '__main__':
    success = setup_database()
    sys.exit(0 if success else 1)

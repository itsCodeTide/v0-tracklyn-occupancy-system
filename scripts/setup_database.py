#!/usr/bin/env python3
"""
Database setup script for Tracklyn Occupancy System
This script sets up the database schema and initial data
"""

import asyncio
import os
from urllib.parse import urlparse
import asyncpg

async def setup_database():
    """Set up database schema"""
    
    # Get database connection string
    postgres_url = os.getenv('POSTGRES_URL') or os.getenv('POSTGRES_URL_NON_POOLING')
    
    if not postgres_url:
        print("[v0] ERROR: POSTGRES_URL environment variable not set")
        return False
    
    print(f"[v0] Connecting to PostgreSQL...")
    
    try:
        # Parse connection URL
        parsed = urlparse(postgres_url)
        connection = await asyncpg.connect(
            host=parsed.hostname,
            port=parsed.port or 5432,
            user=parsed.username,
            password=parsed.password,
            database=parsed.path.lstrip('/'),
            ssl='require'
        )
        
        print("[v0] Connected successfully!")
        
        # Create profiles table
        print("[v0] Creating profiles table...")
        await connection.execute('''
            CREATE TABLE IF NOT EXISTS profiles (
                id UUID PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
                checked_in BOOLEAN NOT NULL DEFAULT FALSE,
                check_in_time TIMESTAMPTZ,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        ''')
        print("[v0] Profiles table created")
        
        # Create occupancy table
        print("[v0] Creating occupancy table...")
        await connection.execute('''
            CREATE TABLE IF NOT EXISTS occupancy (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                total_seats INTEGER NOT NULL DEFAULT 30,
                occupied_seats INTEGER NOT NULL DEFAULT 0,
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        ''')
        print("[v0] Occupancy table created")
        
        # Enable RLS
        print("[v0] Enabling Row Level Security...")
        await connection.execute('ALTER TABLE profiles ENABLE ROW LEVEL SECURITY')
        await connection.execute('ALTER TABLE occupancy ENABLE ROW LEVEL SECURITY')
        
        # Create RLS policies for profiles
        print("[v0] Creating RLS policies...")
        
        # Drop existing policies if they exist
        policies = [
            ('profiles', 'users_can_view_own_profile'),
            ('profiles', 'users_can_update_own_profile'),
            ('profiles', 'allow_profile_creation'),
            ('profiles', 'admin_can_view_all'),
            ('occupancy', 'authenticated_can_view_occupancy'),
            ('occupancy', 'admin_can_update_occupancy'),
            ('occupancy', 'authenticated_can_update_occupancy'),
            ('occupancy', 'admin_can_insert_occupancy'),
        ]
        
        for table, policy in policies:
            try:
                await connection.execute(f'DROP POLICY IF EXISTS "{policy}" ON {table}')
            except Exception as e:
                print(f"[v0] Warning: Could not drop policy {policy}: {e}")
        
        # Create profile policies
        await connection.execute('''
            CREATE POLICY "users_can_view_own_profile" ON profiles 
            FOR SELECT USING (auth.uid() = id)
        ''')
        
        await connection.execute('''
            CREATE POLICY "users_can_update_own_profile" ON profiles 
            FOR UPDATE USING (auth.uid() = id)
        ''')
        
        await connection.execute('''
            CREATE POLICY "allow_profile_creation" ON profiles 
            FOR INSERT WITH CHECK (auth.uid() = id)
        ''')
        
        await connection.execute('''
            CREATE POLICY "admin_can_view_all" ON profiles 
            FOR SELECT USING (
                EXISTS (
                    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
                )
            )
        ''')
        
        # Create occupancy policies
        await connection.execute('''
            CREATE POLICY "authenticated_can_view_occupancy" ON occupancy 
            FOR SELECT USING (auth.uid() IS NOT NULL)
        ''')
        
        await connection.execute('''
            CREATE POLICY "authenticated_can_update_occupancy" ON occupancy 
            FOR UPDATE USING (auth.uid() IS NOT NULL)
        ''')
        
        await connection.execute('''
            CREATE POLICY "admin_can_insert_occupancy" ON occupancy 
            FOR INSERT WITH CHECK (
                EXISTS (
                    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
                )
            )
        ''')
        
        print("[v0] RLS policies created")
        
        # Insert initial occupancy record
        print("[v0] Inserting initial occupancy record...")
        await connection.execute('''
            INSERT INTO occupancy (total_seats, occupied_seats) 
            VALUES (30, 0)
            ON CONFLICT DO NOTHING
        ''')
        print("[v0] Initial occupancy record inserted")
        
        # Create function for auto-profile creation
        print("[v0] Creating trigger function...")
        await connection.execute('''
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
            $$
        ''')
        print("[v0] Trigger function created")
        
        # Create trigger
        print("[v0] Creating trigger...")
        try:
            await connection.execute('DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users')
        except:
            pass
        
        await connection.execute('''
            CREATE TRIGGER on_auth_user_created
            AFTER INSERT ON auth.users
            FOR EACH ROW
            EXECUTE FUNCTION public.handle_new_user()
        ''')
        print("[v0] Trigger created")
        
        await connection.close()
        print("[v0] ✓ Database setup completed successfully!")
        return True
        
    except Exception as e:
        print(f"[v0] ERROR: Database setup failed: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == '__main__':
    success = asyncio.run(setup_database())
    exit(0 if success else 1)

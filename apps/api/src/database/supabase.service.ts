import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const CLIENT_OPTIONS = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};

@Injectable()
export class SupabaseService {
  private readonly url: string;
  private readonly publishableKey: string;
  private readonly secretKey: string;
  private serviceClient: SupabaseClient | null = null;
  private authClient: SupabaseClient | null = null;

  constructor(private readonly config: ConfigService) {
    this.url = this.config.get<string>("supabase.url") || "";
    this.publishableKey = this.config.get<string>("supabase.publishableKey") || "";
    this.secretKey = this.config.get<string>("supabase.secretKey") || "";
  }

  get isConfigured(): boolean {
    return Boolean(this.url && this.publishableKey && this.secretKey);
  }

  get hasPublicAuth(): boolean {
    return Boolean(this.url && this.publishableKey);
  }

  getServiceClient(): SupabaseClient {
    if (!this.url || !this.secretKey) {
      throw new ServiceUnavailableException(
        "Supabase server credentials are not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY."
      );
    }
    if (!this.serviceClient) {
      this.serviceClient = createClient(this.url, this.secretKey, CLIENT_OPTIONS);
    }
    return this.serviceClient;
  }

  getAuthClient(): SupabaseClient {
    if (!this.url || !this.publishableKey) {
      throw new ServiceUnavailableException(
        "Supabase auth configuration is missing. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY."
      );
    }
    if (!this.authClient) {
      this.authClient = createClient(this.url, this.publishableKey, CLIENT_OPTIONS);
    }
    return this.authClient;
  }

  createUserScopedClient(accessToken: string): SupabaseClient {
    if (!this.url || !this.publishableKey) {
      throw new ServiceUnavailableException("Supabase auth configuration is missing.");
    }
    return createClient(this.url, this.publishableKey, {
      ...CLIENT_OPTIONS,
      global: {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    });
  }

  getPublicStorageUrl(bucket: string, path: string): string {
    const { data } = this.getServiceClient().storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }

  async checkConnection(): Promise<{ connected: boolean; message: string }> {
    if (!this.isConfigured) {
      return {
        connected: false,
        message: "Supabase environment variables are not fully configured.",
      };
    }
    try {
      const { error } = await this.getServiceClient()
        .from("venues")
        .select("id", { head: true, count: "exact" });
      if (error) {
        return { connected: false, message: error.message };
      }
      return { connected: true, message: "Supabase PostgreSQL reachable." };
    } catch (err) {
      return {
        connected: false,
        message: err instanceof Error ? err.message : "Database check failed.",
      };
    }
  }
}


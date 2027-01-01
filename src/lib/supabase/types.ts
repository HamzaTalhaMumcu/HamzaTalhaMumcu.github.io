export type Project = {
  id: string;
  user_id: string;
  name: string;
  product_url: string | null;
  product_description: string | null;
  ad_request: string | null;
  competitors: string[];
  created_at: string;
  updated_at: string;
};

export type ProductAnalysis = {
  id: string;
  project_id: string;
  user_id: string;
  result: {
    summary: string;
    audience: string;
    painPoints: string[];
    promise: string;
    positioning: string;
    differentiators: string[];
    competitorInsights?: string[];
  };
  status: "draft" | "complete" | "failed";
  created_at: string;
  updated_at: string;
};

export type AdvertisingStrategy = {
  id: string;
  project_id: string;
  user_id: string;
  result: {
    objective: string;
    firstTestRecommendation?: string;
    channels: string[];
    messagingPillars: string[];
    creativeDirections: string[];
    adAngles: string[];
    psychologicalAngles?: Array<{
      name: string;
      painPoint: string;
      hooks: { fear: string; curiosity: string; roi: string };
      cta: string;
    }>;
    visualBrief?: string;
    ugcScript?: string;
  };
  created_at: string;
  updated_at: string;
};

export type PsychologicalAngle = {
  name: string;
  painPoint: string;
  hooks: { fear: string; curiosity: string; roi: string };
  cta: string;
};

export function normalizePsychologicalAngles(value: unknown): PsychologicalAngle[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    const hooks = record.hooks && typeof record.hooks === "object"
      ? record.hooks as Record<string, unknown>
      : {};
    const name = typeof record.name === "string"
      ? record.name
      : typeof record.title === "string"
        ? record.title
        : "";
    const painPoint = typeof record.painPoint === "string"
      ? record.painPoint
      : typeof record.description === "string"
        ? record.description
        : "";
    const fear = typeof hooks.fear === "string" ? hooks.fear : "";
    const curiosity = typeof hooks.curiosity === "string" ? hooks.curiosity : "";
    const roi = typeof hooks.roi === "string" ? hooks.roi : "";
    const cta = typeof record.cta === "string"
      ? record.cta
      : typeof record.callToAction === "string"
        ? record.callToAction
        : "";
    if (!name && !painPoint && !fear && !curiosity && !roi && !cta) return [];
    return [{ name, painPoint, hooks: { fear, curiosity, roi }, cta }];
  });
}

export type AdVariantContent = {
  title?: string;
  body?: string;
  cta?: string;
  angle?: string;
  visualBrief?: string;
  ugcScript?: string;
};

export function normalizeAdVariantContent(value: unknown): AdVariantContent {
  if (!value || typeof value !== "object") return {};
  const record = value as Record<string, unknown>;
  const text = (key: string) => typeof record[key] === "string" ? record[key] : undefined;
  return {
    title: text("title"),
    body: text("body"),
    cta: text("cta"),
    angle: text("angle"),
    visualBrief: text("visualBrief"),
    ugcScript: text("ugcScript"),
  };
}

export function normalizeTextArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === "string") return [item];
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    for (const key of ["name", "title", "description", "text", "value"]) {
      if (typeof record[key] === "string") return [record[key]];
    }
    return [];
  });
}

export type AdVariant = {
  id: string;
  project_id: string;
  user_id: string;
  kind: "hook" | "copy";
  content: AdVariantContent;
  position: number;
  created_at: string;
  updated_at: string;
};

export type Campaign = {
  id: string;
  project_id: string;
  user_id: string;
  name: string;
  platform: string;
  status: "draft" | "ready" | "archived";
  objective: string | null;
  strategy_snapshot: Record<string, unknown>;
  creative_snapshot: Array<Record<string, unknown>>;
  created_at: string;
  updated_at: string;
};

export type CampaignAdSet = {
  id: string;
  campaign_id: string;
  user_id: string;
  name: string;
  targeting_notes: string | null;
  created_at: string;
};

export type CampaignAd = {
  id: string;
  ad_set_id: string;
  user_id: string;
  kind: "hook" | "copy";
  content: Record<string, string>;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      customers: {
        Row: {
          customer_id: string;
          user_id: string | null;
          email: string;
          paddle_last_event_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          customer_id: string;
          user_id?: string | null;
          email: string;
          paddle_last_event_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<Database["public"]["Tables"]["customers"]["Insert"], "customer_id">>;
        Relationships: [];
      };
      paddle_transactions: {
        Row: {
          transaction_id: string;
          customer_id: string | null;
          subscription_id: string | null;
          status: string;
          currency_code: string | null;
          total: string | null;
          paddle_last_event_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          transaction_id: string;
          customer_id?: string | null;
          subscription_id?: string | null;
          status: string;
          currency_code?: string | null;
          total?: string | null;
          paddle_last_event_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<Database["public"]["Tables"]["paddle_transactions"]["Insert"], "transaction_id">>;
        Relationships: [];
      };
      processed_webhooks: {
        Row: {
          event_id: string;
          processed_at: string | null;
          status: "processing" | "processed";
          claimed_at: string | null;
          claim_token: string | null;
        };
        Insert: {
          event_id: string;
          processed_at?: string | null;
          status?: "processing" | "processed";
          claimed_at?: string | null;
          claim_token?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["processed_webhooks"]["Insert"]>;
        Relationships: [];
      };
      ai_usage: {
        Row: { user_id: string; period_start: string; generations: number };
        Insert: { user_id: string; period_start?: string; generations?: number };
        Update: Partial<{ period_start: string; generations: number }>;
        Relationships: [];
      };
      feedback: {
        Row: {
          id: string;
          user_id: string;
          email: string;
          category: "general" | "bug" | "feature" | "improvement";
          message: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          email: string;
          category?: "general" | "bug" | "feature" | "improvement";
          message: string;
          created_at?: string;
        };
        Update: Partial<{
          category: "general" | "bug" | "feature" | "improvement";
          message: string;
        }>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          created_at: string;
          updated_at: string;
          brand_name: string | null;
          brand_description: string | null;
          brand_voice: string | null;
          brand_values: string | null;
          preferred_words: string | null;
          avoid_words: string | null;
        };
        Insert: {
          id: string;
          created_at?: string;
          updated_at?: string;
          brand_name?: string | null;
          brand_description?: string | null;
          brand_voice?: string | null;
          brand_values?: string | null;
          preferred_words?: string | null;
          avoid_words?: string | null;
        };
        Update: Partial<Omit<Database["public"]["Tables"]["profiles"]["Insert"], "id">>;
        Relationships: [];
      };
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          plan_id: string;
          status: string;
          provider_customer_id: string | null;
          provider_subscription_id: string | null;
          current_period_end: string | null;
          created_at: string;
          updated_at: string;
          cancelled: boolean;
          scheduled_change_action: string | null;
          scheduled_change_effective_at: string | null;
          price_id: string | null;
          product_id: string | null;
          paddle_created_at: string | null;
          paddle_last_event_at: string | null;
          paddle_items: unknown | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          plan_id: string;
          status: string;
          provider_customer_id?: string | null;
          provider_subscription_id?: string | null;
          current_period_end?: string | null;
          created_at?: string;
          updated_at?: string;
          cancelled?: boolean;
          scheduled_change_action?: string | null;
          scheduled_change_effective_at?: string | null;
          price_id?: string | null;
          product_id?: string | null;
          paddle_created_at?: string | null;
          paddle_last_event_at?: string | null;
          paddle_items?: unknown | null;
        };
        Update: Partial<Omit<Database["public"]["Tables"]["subscriptions"]["Insert"], "id" | "user_id">>;
        Relationships: [];
      };
      projects: {
        Row: Project;
        Insert: Omit<Project, "id" | "created_at" | "updated_at">;
        Update: Partial<Omit<Project, "id" | "user_id" | "created_at" | "updated_at">>;
        Relationships: [];
      };
      campaigns: {
        Row: Campaign;
        Insert: Omit<Campaign, "id" | "created_at" | "updated_at">;
        Update: Partial<Omit<Campaign, "id" | "project_id" | "user_id" | "created_at" | "updated_at">>;
        Relationships: [];
      };
      campaign_ad_sets: {
        Row: CampaignAdSet;
        Insert: Omit<CampaignAdSet, "id" | "created_at">;
        Update: Partial<Omit<CampaignAdSet, "id" | "campaign_id" | "user_id" | "created_at">>;
        Relationships: [];
      };
      campaign_ads: {
        Row: CampaignAd;
        Insert: Omit<CampaignAd, "id" | "created_at">;
        Update: Partial<Omit<CampaignAd, "id" | "ad_set_id" | "user_id" | "created_at">>;
        Relationships: [];
      };
      product_analyses: { Row: ProductAnalysis; Insert: Omit<ProductAnalysis, "id" | "created_at" | "updated_at">; Update: Partial<Omit<ProductAnalysis, "id" | "project_id" | "user_id" | "created_at" | "updated_at">>; Relationships: [] };
      advertising_strategies: { Row: AdvertisingStrategy; Insert: Omit<AdvertisingStrategy, "id" | "created_at" | "updated_at">; Update: Partial<Omit<AdvertisingStrategy, "id" | "project_id" | "user_id" | "created_at" | "updated_at">>; Relationships: [] };
      ad_variants: { Row: AdVariant; Insert: Omit<AdVariant, "id" | "created_at" | "updated_at">; Update: Partial<Omit<AdVariant, "id" | "project_id" | "user_id" | "created_at" | "updated_at">>; Relationships: [] };
    };
    Views: Record<string, never>;
    Functions: {
      upsert_paddle_customer: {
        Args: {
          p_customer_id: string;
          p_user_id: string | null;
          p_email: string;
          p_last_event_at: string;
        };
        Returns: undefined;
      };
      upsert_paddle_subscription: {
        Args: {
          p_subscription_id: string;
          p_user_id: string | null;
          p_customer_id: string;
          p_status: string;
          p_plan_id: string;
          p_price_id: string;
          p_product_id: string;
          p_scheduled_change_action: string | null;
          p_scheduled_change_effective_at: string | null;
          p_paddle_created_at: string;
          p_paddle_items: unknown;
          p_last_event_at: string;
        };
        Returns: undefined;
      };
      upsert_paddle_transaction: {
        Args: {
          p_transaction_id: string;
          p_customer_id: string;
          p_subscription_id: string | null;
          p_status: string;
          p_currency_code: string;
          p_total: string;
          p_last_event_at: string;
        };
        Returns: undefined;
      };
      consume_ai_generation: {
        Args: { p_user_id: string; p_limit?: number };
        Returns: boolean;
      };
      save_project_insights: {
        Args: {
          p_project_id: string;
          p_user_id: string;
          p_analysis: unknown;
          p_strategy: unknown;
          p_variants: unknown;
        };
        Returns: boolean;
      };
      save_hook_variants: {
        Args: {
          p_project_id: string;
          p_user_id: string;
          p_variants: unknown;
        };
        Returns: boolean;
      };
      create_draft_campaign: {
        Args: {
          p_project_id: string;
          p_user_id: string;
          p_name: string;
        };
        Returns: string;
      };
      claim_processed_webhook: {
        Args: { p_event_id: string };
        Returns: Array<{
          outcome: string;
          claim_token: string | null;
        }>;
      };
      complete_processed_webhook: {
        Args: {
          p_event_id: string;
          p_claim_token: string;
        };
        Returns: boolean;
      };
      release_processed_webhook: {
        Args: {
          p_event_id: string;
          p_claim_token: string;
        };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

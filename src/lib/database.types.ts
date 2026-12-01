export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      basket_items: {
        Row: {
          basket_id: string
          client_product_key: string | null
          created_at: string
          id: string
          line_total: number | null
          notes: string | null
          product_id: string | null
          product_name_snapshot: string
          quantity: number
          retailer_product_id: string | null
          unit: string
          unit_price_snapshot: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          basket_id: string
          client_product_key?: string | null
          created_at?: string
          id?: string
          line_total?: never
          notes?: string | null
          product_id?: string | null
          product_name_snapshot: string
          quantity?: number
          retailer_product_id?: string | null
          unit?: string
          unit_price_snapshot?: number
          updated_at?: string
        }
        Update: {
          basket_id?: string
          client_product_key?: string | null
          created_at?: string
          id?: string
          line_total?: never
          notes?: string | null
          product_id?: string | null
          product_name_snapshot?: string
          quantity?: number
          retailer_product_id?: string | null
          unit?: string
          unit_price_snapshot?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "basket_items_basket_id_fkey"
            columns: ["basket_id"]
            isOneToOne: false
            referencedRelation: "baskets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "basket_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "basket_items_retailer_product_id_fkey"
            columns: ["retailer_product_id"]
            isOneToOne: false
            referencedRelation: "retailer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      basket_substitutions: {
        Row: {
          basket_item_id: string
          created_at: string
          id: string
          reason: string | null
          replacement_retailer_product_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          basket_item_id: string
          created_at?: string
          id?: string
          reason?: string | null
          replacement_retailer_product_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          basket_item_id?: string
          created_at?: string
          id?: string
          reason?: string | null
          replacement_retailer_product_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "basket_substitutions_basket_item_id_fkey"
            columns: ["basket_item_id"]
            isOneToOne: false
            referencedRelation: "basket_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "basket_substitutions_replacement_retailer_product_id_fkey"
            columns: ["replacement_retailer_product_id"]
            isOneToOne: false
            referencedRelation: "retailer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      baskets: {
        Row: {
          budget_target: number | null
          created_at: string
          currency_code: string
          household_id: string
          id: string
          status: string
          store_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          budget_target?: number | null
          created_at?: string
          currency_code?: string
          household_id: string
          id?: string
          status?: string
          store_id?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          budget_target?: number | null
          created_at?: string
          currency_code?: string
          household_id?: string
          id?: string
          status?: string
          store_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "baskets_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "baskets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_import_jobs: {
        Row: {
          created_at: string
          created_by: string | null
          error_summary: string | null
          failed_rows: number
          file_name: string | null
          finished_at: string | null
          id: string
          processed_rows: number
          retailer_id: string
          source_type: string
          started_at: string | null
          status: string
          store_id: string | null
          total_rows: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          error_summary?: string | null
          failed_rows?: number
          file_name?: string | null
          finished_at?: string | null
          id?: string
          processed_rows?: number
          retailer_id: string
          source_type: string
          started_at?: string | null
          status?: string
          store_id?: string | null
          total_rows?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          error_summary?: string | null
          failed_rows?: number
          file_name?: string | null
          finished_at?: string | null
          id?: string
          processed_rows?: number
          retailer_id?: string
          source_type?: string
          started_at?: string | null
          status?: string
          store_id?: string | null
          total_rows?: number
        }
        Relationships: [
          {
            foreignKeyName: "catalog_import_jobs_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalog_import_jobs_store_id_retailer_id_fkey"
            columns: ["store_id", "retailer_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id", "retailer_id"]
          },
        ]
      }
      checkout_handoffs: {
        Row: {
          basket_id: string
          checkout_url: string | null
          created_at: string
          external_reference: string | null
          id: string
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          basket_id: string
          checkout_url?: string | null
          created_at?: string
          external_reference?: string | null
          id?: string
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          basket_id?: string
          checkout_url?: string | null
          created_at?: string
          external_reference?: string | null
          id?: string
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkout_handoffs_basket_id_fkey"
            columns: ["basket_id"]
            isOneToOne: false
            referencedRelation: "baskets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_handoffs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      household_preferences: {
        Row: {
          budget_target: number | null
          dietary_preferences: string[]
          excluded_ingredients: string[]
          household_id: string
          id: string
          other_preferences: NonNullable<Json>
          preferred_brands: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          budget_target?: number | null
          dietary_preferences?: string[]
          excluded_ingredients?: string[]
          household_id: string
          id?: string
          other_preferences?: NonNullable<Json>
          preferred_brands?: string[]
          updated_at?: string
        }
        Update: {
          budget_target?: number | null
          dietary_preferences?: string[]
          excluded_ingredients?: string[]
          household_id?: string
          id?: string
          other_preferences?: NonNullable<Json>
          preferred_brands?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_preferences_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: true
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          city: string | null
          created_at: string
          currency_code: string
          display_name: string
          household_size: number | null
          id: string
          region: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          currency_code?: string
          display_name?: string
          household_size?: number | null
          id?: string
          region?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          city?: string | null
          created_at?: string
          currency_code?: string
          display_name?: string
          household_size?: number | null
          id?: string
          region?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      inventory_snapshots: {
        Row: {
          availability: string
          id: string
          observed_at: string
          quantity_available: number | null
          retailer_id: string
          retailer_product_id: string
          source: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          availability?: string
          id?: string
          observed_at?: string
          quantity_available?: number | null
          retailer_id: string
          retailer_product_id: string
          source?: string
          store_id: string
        }
        Update: {
          availability?: string
          id?: string
          observed_at?: string
          quantity_available?: number | null
          retailer_id?: string
          retailer_product_id?: string
          source?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_snapshots_retailer_product_id_retailer_id_fkey"
            columns: ["retailer_product_id", "retailer_id"]
            isOneToOne: false
            referencedRelation: "retailer_products"
            referencedColumns: ["id", "retailer_id"]
          },
          {
            foreignKeyName: "inventory_snapshots_store_id_retailer_id_fkey"
            columns: ["store_id", "retailer_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id", "retailer_id"]
          },
        ]
      }
      meal_plans: {
        Row: {
          created_at: string
          end_date: string
          household_id: string
          id: string
          start_date: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          household_id: string
          id?: string
          start_date: string
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          household_id?: string
          id?: string
          start_date?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_plans_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      planned_meals: {
        Row: {
          created_at: string
          id: string
          ingredients: NonNullable<Json>
          meal_date: string
          meal_plan_id: string
          meal_slot: string
          notes: string | null
          servings: number
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ingredients?: NonNullable<Json>
          meal_date: string
          meal_plan_id: string
          meal_slot: string
          notes?: string | null
          servings?: number
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          ingredients?: NonNullable<Json>
          meal_date?: string
          meal_plan_id?: string
          meal_slot?: string
          notes?: string | null
          servings?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "planned_meals_meal_plan_id_fkey"
            columns: ["meal_plan_id"]
            isOneToOne: false
            referencedRelation: "meal_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      product_catalog: {
        Row: {
          base_unit: string | null
          brand: string | null
          category_id: string | null
          created_at: string
          description: string | null
          gtin: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_unit?: string | null
          brand?: string | null
          category_id?: string | null
          created_at?: string
          description?: string | null
          gtin?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          base_unit?: string | null
          brand?: string | null
          category_id?: string | null
          created_at?: string
          description?: string | null
          gtin?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_catalog_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          preferred_language: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          preferred_language?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          preferred_language?: string
          updated_at?: string
        }
        Relationships: []
      }
      retailer_integrations: {
        Row: {
          configuration: NonNullable<Json>
          created_at: string
          id: string
          last_error_summary: string | null
          last_synced_at: string | null
          provider: string
          retailer_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          configuration?: NonNullable<Json>
          created_at?: string
          id?: string
          last_error_summary?: string | null
          last_synced_at?: string | null
          provider: string
          retailer_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          configuration?: NonNullable<Json>
          created_at?: string
          id?: string
          last_error_summary?: string | null
          last_synced_at?: string | null
          provider?: string
          retailer_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "retailer_integrations_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
        ]
      }
      retailer_memberships: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          retailer_id: string
          role: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          retailer_id: string
          role: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          retailer_id?: string
          role?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "retailer_memberships_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
        ]
      }
      retailer_products: {
        Row: {
          barcode: string | null
          created_at: string
          display_name: string | null
          id: string
          is_active: boolean
          is_published: boolean
          metadata: NonNullable<Json>
          pack_quantity: number
          pack_unit: string
          product_id: string
          retailer_id: string
          retailer_sku: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          is_active?: boolean
          is_published?: boolean
          metadata?: NonNullable<Json>
          pack_quantity?: number
          pack_unit?: string
          product_id: string
          retailer_id: string
          retailer_sku: string
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          is_active?: boolean
          is_published?: boolean
          metadata?: NonNullable<Json>
          pack_quantity?: number
          pack_unit?: string
          product_id?: string
          retailer_id?: string
          retailer_sku?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "retailer_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retailer_products_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
        ]
      }
      retailers: {
        Row: {
          country_code: string
          created_at: string
          created_by: string
          id: string
          legal_name: string | null
          name: string
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string
          created_at?: string
          created_by: string
          id?: string
          legal_name?: string | null
          name: string
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          country_code?: string
          created_at?: string
          created_by?: string
          id?: string
          legal_name?: string | null
          name?: string
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      saved_items: {
        Row: {
          created_at: string
          household_id: string
          id: string
          product_id: string | null
          retailer_product_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          household_id: string
          id?: string
          product_id?: string | null
          retailer_product_id?: string | null
        }
        Update: {
          created_at?: string
          household_id?: string
          id?: string
          product_id?: string | null
          retailer_product_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "saved_items_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_items_retailer_product_id_fkey"
            columns: ["retailer_product_id"]
            isOneToOne: false
            referencedRelation: "retailer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      shopper_events: {
        Row: {
          actor_user_id: string | null
          consent_status: string
          event_name: string
          event_properties: NonNullable<Json>
          id: string
          occurred_at: string
          product_id: string | null
          received_at: string
          retailer_id: string
          retailer_product_id: string | null
          session_id: string
          store_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          consent_status: string
          event_name: string
          event_properties?: NonNullable<Json>
          id?: string
          occurred_at: string
          product_id?: string | null
          received_at?: string
          retailer_id: string
          retailer_product_id?: string | null
          session_id: string
          store_id?: string | null
        }
        Update: {
          actor_user_id?: string | null
          consent_status?: string
          event_name?: string
          event_properties?: NonNullable<Json>
          id?: string
          occurred_at?: string
          product_id?: string | null
          received_at?: string
          retailer_id?: string
          retailer_product_id?: string | null
          session_id?: string
          store_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shopper_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopper_events_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopper_events_retailer_product_id_retailer_id_fkey"
            columns: ["retailer_product_id", "retailer_id"]
            isOneToOne: false
            referencedRelation: "retailer_products"
            referencedColumns: ["id", "retailer_id"]
          },
          {
            foreignKeyName: "shopper_events_store_id_retailer_id_fkey"
            columns: ["store_id", "retailer_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id", "retailer_id"]
          },
        ]
      }
      store_prices: {
        Row: {
          created_at: string
          currency_code: string
          id: string
          retailer_id: string
          retailer_product_id: string
          source: string
          store_id: string
          unit_price: number
          valid_from: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency_code?: string
          id?: string
          retailer_id: string
          retailer_product_id: string
          source?: string
          store_id: string
          unit_price: number
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          currency_code?: string
          id?: string
          retailer_id?: string
          retailer_product_id?: string
          source?: string
          store_id?: string
          unit_price?: number
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_prices_retailer_product_id_retailer_id_fkey"
            columns: ["retailer_product_id", "retailer_id"]
            isOneToOne: false
            referencedRelation: "retailer_products"
            referencedColumns: ["id", "retailer_id"]
          },
          {
            foreignKeyName: "store_prices_store_id_retailer_id_fkey"
            columns: ["store_id", "retailer_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id", "retailer_id"]
          },
        ]
      }
      stores: {
        Row: {
          address_line: string | null
          city: string | null
          country_code: string
          created_at: string
          currency_code: string
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          neighborhood: string | null
          opening_hours: NonNullable<Json>
          region: string | null
          retailer_id: string
          status: string
          store_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          city?: string | null
          country_code?: string
          created_at?: string
          currency_code?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          neighborhood?: string | null
          opening_hours?: NonNullable<Json>
          region?: string | null
          retailer_id: string
          status?: string
          store_code?: string | null
          updated_at?: string
        }
        Update: {
          address_line?: string | null
          city?: string | null
          country_code?: string
          created_at?: string
          currency_code?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          neighborhood?: string | null
          opening_hours?: NonNullable<Json>
          region?: string | null
          retailer_id?: string
          status?: string
          store_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stores_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      sync_basket_items: {
        Args: {
          p_basket_id: string
          p_items: Json
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

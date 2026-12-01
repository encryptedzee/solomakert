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
          selected_option_ids: string[]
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
          selected_option_ids?: string[]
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
          selected_option_ids?: string[]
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
      checkout_sessions: {
        Row: {
          checkout_code: string
          created_at: string
          currency_code: string
          delivery_total: number | null
          household_id: string
          id: string
          status: string
          subtotal: number
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checkout_code: string
          created_at?: string
          currency_code?: string
          delivery_total?: number | null
          household_id: string
          id?: string
          status?: string
          subtotal?: number
          total_amount: number
          updated_at?: string
        }
        Update: {
          checkout_code?: string
          created_at?: string
          currency_code?: string
          delivery_total?: number | null
          household_id?: string
          id?: string
          status?: string
          subtotal?: number
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkout_sessions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_jobs: {
        Row: {
          assigned_at: string | null
          assigned_driver_name: string | null
          assigned_driver_phone: string | null
          assigned_driver_user_id: string | null
          created_at: string
          current_latitude: number | null
          current_longitude: number | null
          delivered_at: string | null
          eta_minutes: number | null
          id: string
          location_updated_at: string | null
          order_id: string
          picked_up_at: string | null
          retailer_id: string
          status: string
          updated_at: string
          vehicle_label: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          assigned_driver_name?: string | null
          assigned_driver_phone?: string | null
          assigned_driver_user_id?: string | null
          created_at?: string
          current_latitude?: number | null
          current_longitude?: number | null
          delivered_at?: string | null
          eta_minutes?: number | null
          id?: string
          location_updated_at?: string | null
          order_id: string
          picked_up_at?: string | null
          retailer_id: string
          status?: string
          updated_at?: string
          vehicle_label?: string | null
        }
        Update: {
          assigned_at?: string | null
          assigned_driver_name?: string | null
          assigned_driver_phone?: string | null
          assigned_driver_user_id?: string | null
          created_at?: string
          current_latitude?: number | null
          current_longitude?: number | null
          delivered_at?: string | null
          eta_minutes?: number | null
          id?: string
          location_updated_at?: string | null
          order_id?: string
          picked_up_at?: string | null
          retailer_id?: string
          status?: string
          updated_at?: string
          vehicle_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_jobs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "merchant_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_jobs_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_location_updates: {
        Row: {
          accuracy_meters: number | null
          delivery_job_id: string
          heading_degrees: number | null
          id: string
          latitude: number
          longitude: number
          recorded_at: string
          speed_meters_per_second: number | null
        }
        ComputedFields: never
        Insert: {
          accuracy_meters?: number | null
          delivery_job_id: string
          heading_degrees?: number | null
          id?: string
          latitude: number
          longitude: number
          recorded_at?: string
          speed_meters_per_second?: number | null
        }
        Update: {
          accuracy_meters?: number | null
          delivery_job_id?: string
          heading_degrees?: number | null
          id?: string
          latitude?: number
          longitude?: number
          recorded_at?: string
          speed_meters_per_second?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_location_updates_delivery_job_id_fkey"
            columns: ["delivery_job_id"]
            isOneToOne: false
            referencedRelation: "delivery_jobs"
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
      merchant_order_items: {
        Row: {
          created_at: string
          id: string
          item_type: string
          line_total: number
          order_id: string
          product_id: string | null
          product_name_snapshot: string
          option_price_delta: number
          selected_options_snapshot: Json
          quantity: number
          recipe_title_snapshot: string | null
          retailer_product_id: string | null
          retailer_sku_snapshot: string | null
          unit: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_type?: string
          line_total: number
          order_id: string
          product_id?: string | null
          product_name_snapshot: string
          option_price_delta?: number
          selected_options_snapshot?: Json
          quantity: number
          recipe_title_snapshot?: string | null
          retailer_product_id?: string | null
          retailer_sku_snapshot?: string | null
          unit: string
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          item_type?: string
          line_total?: number
          order_id?: string
          product_id?: string | null
          product_name_snapshot?: string
          option_price_delta?: number
          selected_options_snapshot?: Json
          quantity?: number
          recipe_title_snapshot?: string | null
          retailer_product_id?: string | null
          retailer_sku_snapshot?: string | null
          unit?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "merchant_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "merchant_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merchant_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merchant_order_items_retailer_product_id_fkey"
            columns: ["retailer_product_id"]
            isOneToOne: false
            referencedRelation: "retailer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_order_status_events: {
        Row: {
          actor_type: string
          actor_user_id: string | null
          from_status: string | null
          id: string
          note: string | null
          occurred_at: string
          order_id: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor_type: string
          actor_user_id?: string | null
          from_status?: string | null
          id?: string
          note?: string | null
          occurred_at?: string
          order_id: string
          to_status: string
        }
        Update: {
          actor_type?: string
          actor_user_id?: string | null
          from_status?: string | null
          id?: string
          note?: string | null
          occurred_at?: string
          order_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_order_status_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "merchant_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_orders: {
        Row: {
          accepted_at: string | null
          basket_id: string | null
          checkout_session_id: string | null
          created_at: string
          currency_code: string
          customer_note: string | null
          delivered_at: string | null
          delivery_address: NonNullable<Json>
          delivery_fee: number | null
          delivery_instructions: string | null
          fulfillment_type: string
          household_id: string
          id: string
          order_code: string
          paid_at: string | null
          payment_provider: string | null
          payment_reference: string | null
          payment_status: string
          retailer_id: string
          shopper_confirmed_at: string | null
          status: string
          store_id: string
          subtotal: number
          total_amount: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          basket_id?: string | null
          checkout_session_id?: string | null
          created_at?: string
          currency_code?: string
          customer_note?: string | null
          delivered_at?: string | null
          delivery_address?: NonNullable<Json>
          delivery_fee?: number | null
          delivery_instructions?: string | null
          fulfillment_type: string
          household_id: string
          id?: string
          order_code: string
          paid_at?: string | null
          payment_provider?: string | null
          payment_reference?: string | null
          payment_status?: string
          retailer_id: string
          shopper_confirmed_at?: string | null
          status?: string
          store_id: string
          subtotal: number
          total_amount?: number | null
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          basket_id?: string | null
          checkout_session_id?: string | null
          created_at?: string
          currency_code?: string
          customer_note?: string | null
          delivered_at?: string | null
          delivery_address?: NonNullable<Json>
          delivery_fee?: number | null
          delivery_instructions?: string | null
          fulfillment_type?: string
          household_id?: string
          id?: string
          order_code?: string
          paid_at?: string | null
          payment_provider?: string | null
          payment_reference?: string | null
          payment_status?: string
          retailer_id?: string
          shopper_confirmed_at?: string | null
          status?: string
          store_id?: string
          subtotal?: number
          total_amount?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_orders_basket_id_fkey"
            columns: ["basket_id"]
            isOneToOne: false
            referencedRelation: "baskets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merchant_orders_checkout_session_id_fkey"
            columns: ["checkout_session_id"]
            isOneToOne: false
            referencedRelation: "checkout_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merchant_orders_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merchant_orders_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merchant_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_payment_destinations: {
        Row: {
          created_at: string
          currency_code: string
          destination_type: string
          display_label: string
          external_destination_token: string
          id: string
          provider_code: string
          retailer_id: string
          status: string
          updated_at: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency_code?: string
          destination_type: string
          display_label: string
          external_destination_token: string
          id?: string
          provider_code: string
          retailer_id: string
          status?: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          currency_code?: string
          destination_type?: string
          display_label?: string
          external_destination_token?: string
          id?: string
          provider_code?: string
          retailer_id?: string
          status?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "merchant_payment_destinations_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_storefronts: {
        Row: {
          about: string | null
          business_hours: NonNullable<Json>
          cover_image_url: string | null
          created_at: string
          display_name: string
          id: string
          is_published: boolean
          logo_url: string | null
          primary_vertical: string
          public_email: string | null
          public_phone: string | null
          retailer_id: string
          slug: string
          social_links: NonNullable<Json>
          tagline: string | null
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          business_hours?: NonNullable<Json>
          cover_image_url?: string | null
          created_at?: string
          display_name: string
          id?: string
          is_published?: boolean
          logo_url?: string | null
          primary_vertical?: string
          public_email?: string | null
          public_phone?: string | null
          retailer_id: string
          slug: string
          social_links?: NonNullable<Json>
          tagline?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          about?: string | null
          business_hours?: NonNullable<Json>
          cover_image_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          is_published?: boolean
          logo_url?: string | null
          primary_vertical?: string
          public_email?: string | null
          public_phone?: string | null
          retailer_id?: string
          slug?: string
          social_links?: NonNullable<Json>
          tagline?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "merchant_storefronts_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: true
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_subscription_plans: {
        Row: {
          billing_interval: string
          created_at: string
          currency_code: string
          description: string
          features: Json
          id: string
          limits: Json
          name: string
          plan_code: string
          price_amount: number
          provider_plan_reference: string | null
          sort_order: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_interval: string
          created_at?: string
          currency_code?: string
          description?: string
          features?: Json
          id?: string
          limits?: Json
          name: string
          plan_code: string
          price_amount: number
          provider_plan_reference?: string | null
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Update: {
          billing_interval?: string
          created_at?: string
          currency_code?: string
          description?: string
          features?: Json
          id?: string
          limits?: Json
          name?: string
          plan_code?: string
          price_amount?: number
          provider_plan_reference?: string | null
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      merchant_subscription_invoices: {
        Row: {
          amount: number
          billing_provider: string | null
          created_at: string
          currency_code: string
          due_at: string | null
          external_invoice_id: string | null
          id: string
          paid_at: string | null
          period_end: string | null
          period_start: string | null
          plan_code: string
          provider_reference: string | null
          retailer_id: string
          status: string
          subscription_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          billing_provider?: string | null
          created_at?: string
          currency_code?: string
          due_at?: string | null
          external_invoice_id?: string | null
          id?: string
          paid_at?: string | null
          period_end?: string | null
          period_start?: string | null
          plan_code: string
          provider_reference?: string | null
          retailer_id: string
          status?: string
          subscription_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          billing_provider?: string | null
          created_at?: string
          currency_code?: string
          due_at?: string | null
          external_invoice_id?: string | null
          id?: string
          paid_at?: string | null
          period_end?: string | null
          period_start?: string | null
          plan_code?: string
          provider_reference?: string | null
          retailer_id?: string
          status?: string
          subscription_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_subscription_invoices_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merchant_subscription_invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "merchant_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_subscriptions: {
        Row: {
          billing_interval: string | null
          billing_provider: string | null
          cancelled_at: string | null
          created_at: string
          currency_code: string
          current_period_end: string | null
          current_period_start: string | null
          external_subscription_id: string | null
          id: string
          next_billing_at: string | null
          plan_code: string
          plan_id: string | null
          price_amount: number | null
          retailer_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_interval?: string | null
          billing_provider?: string | null
          cancelled_at?: string | null
          created_at?: string
          currency_code?: string
          current_period_end?: string | null
          current_period_start?: string | null
          external_subscription_id?: string | null
          id?: string
          next_billing_at?: string | null
          plan_code?: string
          plan_id?: string | null
          price_amount?: number | null
          retailer_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          billing_interval?: string | null
          billing_provider?: string | null
          cancelled_at?: string | null
          created_at?: string
          currency_code?: string
          current_period_end?: string | null
          current_period_start?: string | null
          external_subscription_id?: string | null
          id?: string
          next_billing_at?: string | null
          plan_code?: string
          plan_id?: string | null
          price_amount?: number | null
          retailer_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "merchant_subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merchant_subscriptions_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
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
      platform_payment_intents: {
        Row: {
          amount: number
          authorized_at: string | null
          captured_at: string | null
          checkout_session_id: string
          checkout_url: string | null
          created_at: string
          currency_code: string
          external_reference: string | null
          failure_code: string | null
          failure_message: string | null
          id: string
          idempotency_key: string
          payment_method: string
          provider_code: string
          status: string
          settlement_split_snapshot: Json
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          authorized_at?: string | null
          captured_at?: string | null
          checkout_session_id: string
          checkout_url?: string | null
          created_at?: string
          currency_code?: string
          external_reference?: string | null
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          idempotency_key: string
          payment_method: string
          provider_code: string
          status?: string
          settlement_split_snapshot?: Json
          updated_at?: string
        }
        Update: {
          amount?: number
          authorized_at?: string | null
          captured_at?: string | null
          checkout_session_id?: string
          checkout_url?: string | null
          created_at?: string
          currency_code?: string
          external_reference?: string | null
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          idempotency_key?: string
          payment_method?: string
          provider_code?: string
          status?: string
          settlement_split_snapshot?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_payment_intents_checkout_session_id_fkey"
            columns: ["checkout_session_id"]
            isOneToOne: false
            referencedRelation: "checkout_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_payment_webhook_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          payment_intent_id: string | null
          processed_at: string | null
          processing_error: string | null
          provider_code: string
          provider_event_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          payment_intent_id?: string | null
          processed_at?: string | null
          processing_error?: string | null
          provider_code: string
          provider_event_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          payment_intent_id?: string | null
          processed_at?: string | null
          processing_error?: string | null
          provider_code?: string
          provider_event_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_payment_webhook_events_payment_intent_id_fkey"
            columns: ["payment_intent_id"]
            isOneToOne: false
            referencedRelation: "platform_payment_intents"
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
          description: string | null
          icon_key: string | null
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
          vertical_code: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          icon_key?: string | null
          id?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
          vertical_code?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          icon_key?: string | null
          id?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
          vertical_code?: string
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
          shopper_analytics_consent: boolean
          shopper_analytics_consent_updated_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          preferred_language?: string
          shopper_analytics_consent?: boolean
          shopper_analytics_consent_updated_at?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          preferred_language?: string
          shopper_analytics_consent?: boolean
          shopper_analytics_consent_updated_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      recipe_ingredients: {
        Row: {
          created_at: string
          id: string
          ingredient_name: string
          is_optional: boolean
          preparation_note: string | null
          product_id: string | null
          quantity: number
          recipe_id: string
          sort_order: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ingredient_name: string
          is_optional?: boolean
          preparation_note?: string | null
          product_id?: string | null
          quantity: number
          recipe_id: string
          sort_order?: number
          unit: string
        }
        Update: {
          created_at?: string
          id?: string
          ingredient_name?: string
          is_optional?: boolean
          preparation_note?: string | null
          product_id?: string | null
          quantity?: number
          recipe_id?: string
          sort_order?: number
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredients_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      recipes: {
        Row: {
          cook_minutes: number | null
          created_at: string
          created_by: string
          cuisine: string | null
          default_servings: number
          description: string | null
          id: string
          image_urls: NonNullable<Json>
          instructions: NonNullable<Json>
          meal_type: string
          prep_minutes: number | null
          retailer_id: string | null
          slug: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cook_minutes?: number | null
          created_at?: string
          created_by: string
          cuisine?: string | null
          default_servings?: number
          description?: string | null
          id?: string
          image_urls?: NonNullable<Json>
          instructions?: NonNullable<Json>
          meal_type?: string
          prep_minutes?: number | null
          retailer_id?: string | null
          slug?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          cook_minutes?: number | null
          created_at?: string
          created_by?: string
          cuisine?: string | null
          default_servings?: number
          description?: string | null
          id?: string
          image_urls?: NonNullable<Json>
          instructions?: NonNullable<Json>
          meal_type?: string
          prep_minutes?: number | null
          retailer_id?: string | null
          slug?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipes_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
        ]
      }
      retailer_api_keys: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          key_hash: string
          key_prefix: string
          label: string
          last_used_at: string | null
          retailer_id: string
          revoked_at: string | null
          scopes: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          label: string
          last_used_at?: string | null
          retailer_id: string
          revoked_at?: string | null
          scopes?: string[]
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          label?: string
          last_used_at?: string | null
          retailer_id?: string
          revoked_at?: string | null
          scopes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "retailer_api_keys_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
        ]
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
      retailer_product_option_groups: {
        Row: {
          created_at: string
          id: string
          is_required: boolean
          maximum_selected: number
          minimum_selected: number
          name: string
          retailer_id: string
          retailer_product_id: string
          selection_type: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_required?: boolean
          maximum_selected?: number
          minimum_selected?: number
          name: string
          retailer_id: string
          retailer_product_id: string
          selection_type?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_required?: boolean
          maximum_selected?: number
          minimum_selected?: number
          name?: string
          retailer_id?: string
          retailer_product_id?: string
          selection_type?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "retailer_product_option_groups_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retailer_product_option_groups_retailer_product_id_fkey"
            columns: ["retailer_product_id"]
            isOneToOne: false
            referencedRelation: "retailer_products"
            referencedColumns: ["id"]
          },
        ]
      }
      retailer_product_options: {
        Row: {
          attributes: NonNullable<Json>
          created_at: string
          id: string
          is_available: boolean
          name: string
          option_group_id: string
          price_delta: number
          retailer_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          attributes?: NonNullable<Json>
          created_at?: string
          id?: string
          is_available?: boolean
          name: string
          option_group_id: string
          price_delta?: number
          retailer_id: string
          sort_order?: number
        }
        Update: {
          attributes?: NonNullable<Json>
          created_at?: string
          id?: string
          is_available?: boolean
          name?: string
          option_group_id?: string
          price_delta?: number
          retailer_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "retailer_product_options_option_group_id_fkey"
            columns: ["option_group_id"]
            isOneToOne: false
            referencedRelation: "retailer_product_option_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retailer_product_options_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
        ]
      }
      retailer_products: {
        Row: {
          attributes: NonNullable<Json>
          barcode: string | null
          created_at: string
          display_name: string | null
          id: string
          image_urls: NonNullable<Json>
          is_active: boolean
          is_featured: boolean
          is_published: boolean
          listing_type: string
          metadata: NonNullable<Json>
          pack_quantity: number
          pack_unit: string
          parent_product_id: string | null
          product_id: string
          retailer_id: string
          retailer_sku: string
          short_description: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attributes?: NonNullable<Json>
          barcode?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          image_urls?: NonNullable<Json>
          is_active?: boolean
          is_featured?: boolean
          is_published?: boolean
          listing_type?: string
          metadata?: NonNullable<Json>
          pack_quantity?: number
          pack_unit?: string
          parent_product_id?: string | null
          product_id: string
          retailer_id: string
          retailer_sku: string
          short_description?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          attributes?: NonNullable<Json>
          barcode?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          image_urls?: NonNullable<Json>
          is_active?: boolean
          is_featured?: boolean
          is_published?: boolean
          listing_type?: string
          metadata?: NonNullable<Json>
          pack_quantity?: number
          pack_unit?: string
          parent_product_id?: string | null
          product_id?: string
          retailer_id?: string
          retailer_sku?: string
          short_description?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "retailer_products_parent_product_id_fkey"
            columns: ["parent_product_id"]
            isOneToOne: false
            referencedRelation: "retailer_products"
            referencedColumns: ["id"]
          },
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
          business_timezone: string
          country_code: string
          cover_image_url: string | null
          created_at: string
          created_by: string
          default_language: string
          description: string | null
          id: string
          legal_name: string | null
          logo_url: string | null
          merchant_type: string
          name: string
          onboarding_completed_at: string | null
          public_email: string | null
          public_phone: string | null
          slug: string
          status: string
          support_email: string | null
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          business_timezone?: string
          country_code?: string
          cover_image_url?: string | null
          created_at?: string
          created_by: string
          default_language?: string
          description?: string | null
          id?: string
          legal_name?: string | null
          logo_url?: string | null
          merchant_type?: string
          name: string
          onboarding_completed_at?: string | null
          public_email?: string | null
          public_phone?: string | null
          slug: string
          status?: string
          support_email?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          business_timezone?: string
          country_code?: string
          cover_image_url?: string | null
          created_at?: string
          created_by?: string
          default_language?: string
          description?: string | null
          id?: string
          legal_name?: string | null
          logo_url?: string | null
          merchant_type?: string
          name?: string
          onboarding_completed_at?: string | null
          public_email?: string | null
          public_phone?: string | null
          slug?: string
          status?: string
          support_email?: string | null
          updated_at?: string
          website_url?: string | null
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
          default_delivery_fee: number | null
          delivery_enabled: boolean
          delivery_notes: string | null
          id: string
          latitude: number | null
          longitude: number | null
          minimum_order_amount: number | null
          name: string
          neighborhood: string | null
          opening_hours: NonNullable<Json>
          pickup_enabled: boolean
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
          default_delivery_fee?: number | null
          delivery_enabled?: boolean
          delivery_notes?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          minimum_order_amount?: number | null
          name: string
          neighborhood?: string | null
          opening_hours?: NonNullable<Json>
          pickup_enabled?: boolean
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
          default_delivery_fee?: number | null
          delivery_enabled?: boolean
          delivery_notes?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          minimum_order_amount?: number | null
          name?: string
          neighborhood?: string | null
          opening_hours?: NonNullable<Json>
          pickup_enabled?: boolean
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
      user_notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          notification_type: string
          order_id: string | null
          read_at: string | null
          retailer_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          notification_type: string
          order_id?: string | null
          read_at?: string | null
          retailer_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          notification_type?: string
          order_id?: string | null
          read_at?: string | null
          retailer_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_merchant_recipe_with_ingredients: {
        Args: { p_ingredients: Json; p_recipe: Json; p_retailer_id: string }
        Returns: string
      }
      assign_merchant_delivery_driver: {
        Args: {
          p_driver_name: string
          p_driver_phone: string
          p_driver_user_id: string
          p_eta_minutes?: number
          p_order_id: string
          p_vehicle_label?: string
        }
        Returns: string
      }
      confirm_shopper_delivery_received: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      get_merchant_intelligence: {
        Args: { p_from: string; p_retailer_id: string; p_to: string }
        Returns: {
          event_count: number
          event_day: string
          event_name: string
          unique_products: number
          unique_sessions: number
        }[]
      }
      place_merchant_checkout: {
        Args: { p_baskets: Json; p_idempotency_key: string }
        Returns: {
          checkout_code: string
          checkout_session_id: string
          delivery_total: number
          merchant_order_count: number
          subtotal: number
          total_amount: number
        }[]
      }
      place_merchant_order: {
        Args: {
          p_basket_id: string
          p_customer_note?: string
          p_delivery_address?: Json
          p_fulfillment_type: string
        }
        Returns: {
          delivery_fee: number
          order_code: string
          order_id: string
          order_status: string
          payment_status: string
          subtotal: number
          total_amount: number
        }[]
      }
      record_merchant_delivery_location: {
        Args: {
          p_accuracy_meters?: number
          p_delivery_job_id: string
          p_heading_degrees?: number
          p_latitude: number
          p_longitude: number
          p_speed_meters_per_second?: number
        }
        Returns: string
      }
      set_merchant_order_delivery_fee: {
        Args: { p_delivery_fee: number; p_note?: string; p_order_id: string }
        Returns: undefined
      }
      sync_basket_items: {
        Args: { p_basket_id: string; p_items: Json }
        Returns: undefined
      }
      transition_driver_delivery_job: {
        Args: {
          p_delivery_job_id: string
          p_next_status: string
          p_note?: string
        }
        Returns: string
      }
      transition_merchant_order: {
        Args: { p_next_status: string; p_note?: string; p_order_id: string }
        Returns: string
      }
      transition_merchant_order_from_api: {
        Args: {
          p_api_key_hash: string
          p_next_status: string
          p_note?: string
          p_order_id: string
        }
        Returns: string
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

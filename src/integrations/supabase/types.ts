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
      departures: {
        Row: {
          cancelled_at: string | null
          created_at: string
          departs_at: string
          fare_lek: number
          from_town: string
          id: string
          is_demo: boolean
          point_lat: number
          point_lng: number
          point_name: string
          reporter_role: string
          seats_left: number
          seats_total: number
          source_sq: string
          status: string
          timing: string
          to_town: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          created_at?: string
          departs_at: string
          fare_lek: number
          from_town: string
          id?: string
          is_demo?: boolean
          point_lat: number
          point_lng: number
          point_name: string
          reporter_role: string
          seats_left: number
          seats_total: number
          source_sq?: string
          status?: string
          timing: string
          to_town: string
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string
          departs_at?: string
          fare_lek?: number
          from_town?: string
          id?: string
          is_demo?: boolean
          point_lat?: number
          point_lng?: number
          point_name?: string
          reporter_role?: string
          seats_left?: number
          seats_total?: number
          source_sq?: string
          status?: string
          timing?: string
          to_town?: string
        }
        Relationships: []
      }
      guesthouses: {
        Row: {
          backup_guesthouse_id: string | null
          car_seats: number | null
          created_at: string
          distance_km: number
          host_name: string
          id: string
          name: string
          road: string
          sort_order: number
          village: string
          walking_hint: string
          walking_minutes: number
        }
        ComputedFields: never
        Insert: {
          backup_guesthouse_id?: string | null
          car_seats?: number | null
          created_at?: string
          distance_km: number
          host_name: string
          id?: string
          name: string
          road?: string
          sort_order?: number
          village?: string
          walking_hint: string
          walking_minutes: number
        }
        Update: {
          backup_guesthouse_id?: string | null
          car_seats?: number | null
          created_at?: string
          distance_km?: number
          host_name?: string
          id?: string
          name?: string
          road?: string
          sort_order?: number
          village?: string
          walking_hint?: string
          walking_minutes?: number
        }
        Relationships: [
          {
            foreignKeyName: "guesthouses_backup_guesthouse_id_fkey"
            columns: ["backup_guesthouse_id"]
            isOneToOne: false
            referencedRelation: "guesthouses"
            referencedColumns: ["id"]
          },
        ]
      }
      licensed_drivers: {
        Row: {
          created_at: string
          id: string
          name: string
          price_lek: number
          seats: number
          sort_order: number
          vehicle: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          price_lek: number
          seats?: number
          sort_order?: number
          vehicle: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          price_lek?: number
          seats?: number
          sort_order?: number
          vehicle?: string
        }
        Relationships: []
      }
      pickup_requests: {
        Row: {
          arrival_at: string
          arrival_point: string
          cancelled_at: string | null
          created_at: string
          guesthouse_id: string
          id: string
          is_demo_bus: boolean
          luggage: string
          meeting_point: string | null
          note: string
          people: number
          pickup_time: string | null
          price_lek: number | null
          reminded_at: string | null
          replied_at: string | null
          reply_en: string | null
          reply_option: string | null
          reply_sq: string | null
          request_en: string
          request_sq: string
          shared_car_id: string | null
          status: string
          tier: number
          tier_history: NonNullable<Json>
          tourist_lang: string
          vehicle: string | null
        }
        ComputedFields: never
        Insert: {
          arrival_at: string
          arrival_point: string
          cancelled_at?: string | null
          created_at?: string
          guesthouse_id: string
          id?: string
          is_demo_bus?: boolean
          luggage: string
          meeting_point?: string | null
          note?: string
          people: number
          pickup_time?: string | null
          price_lek?: number | null
          reminded_at?: string | null
          replied_at?: string | null
          reply_en?: string | null
          reply_option?: string | null
          reply_sq?: string | null
          request_en: string
          request_sq: string
          shared_car_id?: string | null
          status?: string
          tier?: number
          tier_history?: NonNullable<Json>
          tourist_lang?: string
          vehicle?: string | null
        }
        Update: {
          arrival_at?: string
          arrival_point?: string
          cancelled_at?: string | null
          created_at?: string
          guesthouse_id?: string
          id?: string
          is_demo_bus?: boolean
          luggage?: string
          meeting_point?: string | null
          note?: string
          people?: number
          pickup_time?: string | null
          price_lek?: number | null
          reminded_at?: string | null
          replied_at?: string | null
          reply_en?: string | null
          reply_option?: string | null
          reply_sq?: string | null
          request_en?: string
          request_sq?: string
          shared_car_id?: string | null
          status?: string
          tier?: number
          tier_history?: NonNullable<Json>
          tourist_lang?: string
          vehicle?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pickup_requests_guesthouse_id_fkey"
            columns: ["guesthouse_id"]
            isOneToOne: false
            referencedRelation: "guesthouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pickup_requests_shared_car_id_fkey"
            columns: ["shared_car_id"]
            isOneToOne: false
            referencedRelation: "shared_cars"
            referencedColumns: ["id"]
          },
        ]
      }
      questions: {
        Row: {
          answer: string | null
          answer_sq: string | null
          answered_at: string | null
          created_at: string
          id: string
          is_demo: boolean
          question: string
          question_sq: string
          reporter_role: string | null
          status: string
          tourist_lang: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answer_sq?: string | null
          answered_at?: string | null
          created_at?: string
          id?: string
          is_demo?: boolean
          question: string
          question_sq: string
          reporter_role?: string | null
          status?: string
          tourist_lang?: string
        }
        Update: {
          answer?: string | null
          answer_sq?: string | null
          answered_at?: string | null
          created_at?: string
          id?: string
          is_demo?: boolean
          question?: string
          question_sq?: string
          reporter_role?: string | null
          status?: string
          tourist_lang?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          amount_lek: number | null
          created_at: string
          expires_at: string
          free_beds: number | null
          has_atm: boolean | null
          hazard_type: string | null
          help_car: boolean | null
          help_first_aid: boolean | null
          help_offroad: boolean | null
          id: string
          is_demo: boolean
          kind: string
          lat: number | null
          lng: number | null
          pick_type: string | null
          place: string | null
          price_item: string | null
          reporter_role: string
          road_name: string | null
          road_status: string | null
          source_sq: string
          takes_cards: boolean | null
          takes_euro: boolean | null
          texts: NonNullable<Json>
          to_town: string | null
          town: string
          village_status: string | null
        }
        ComputedFields: never
        Insert: {
          amount_lek?: number | null
          created_at?: string
          expires_at: string
          free_beds?: number | null
          has_atm?: boolean | null
          hazard_type?: string | null
          help_car?: boolean | null
          help_first_aid?: boolean | null
          help_offroad?: boolean | null
          id?: string
          is_demo?: boolean
          kind: string
          lat?: number | null
          lng?: number | null
          pick_type?: string | null
          place?: string | null
          price_item?: string | null
          reporter_role: string
          road_name?: string | null
          road_status?: string | null
          source_sq?: string
          takes_cards?: boolean | null
          takes_euro?: boolean | null
          texts?: NonNullable<Json>
          to_town?: string | null
          town: string
          village_status?: string | null
        }
        Update: {
          amount_lek?: number | null
          created_at?: string
          expires_at?: string
          free_beds?: number | null
          has_atm?: boolean | null
          hazard_type?: string | null
          help_car?: boolean | null
          help_first_aid?: boolean | null
          help_offroad?: boolean | null
          id?: string
          is_demo?: boolean
          kind?: string
          lat?: number | null
          lng?: number | null
          pick_type?: string | null
          place?: string | null
          price_item?: string | null
          reporter_role?: string
          road_name?: string | null
          road_status?: string | null
          source_sq?: string
          takes_cards?: boolean | null
          takes_euro?: boolean | null
          texts?: NonNullable<Json>
          to_town?: string | null
          town?: string
          village_status?: string | null
        }
        Relationships: []
      }
      reservations: {
        Row: {
          created_at: string
          decided_at: string | null
          departure_id: string
          id: string
          seats: number
          status: string
          tourist_lang: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          departure_id: string
          id?: string
          seats: number
          status?: string
          tourist_lang?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          departure_id?: string
          id?: string
          seats?: number
          status?: string
          tourist_lang?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_departure_id_fkey"
            columns: ["departure_id"]
            isOneToOne: false
            referencedRelation: "departures"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_cars: {
        Row: {
          bus_at: string
          bus_key: string
          claim_option: string | null
          claimed_at: string | null
          claimed_by: string | null
          claimed_name: string | null
          created_at: string
          id: string
          price_lek: number | null
          released_at: string | null
          seq: number
          status: string
          stop: string
          vehicle: string | null
        }
        ComputedFields: never
        Insert: {
          bus_at: string
          bus_key: string
          claim_option?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          claimed_name?: string | null
          created_at?: string
          id?: string
          price_lek?: number | null
          released_at?: string | null
          seq: number
          status?: string
          stop: string
          vehicle?: string | null
        }
        Update: {
          bus_at?: string
          bus_key?: string
          claim_option?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          claimed_name?: string | null
          created_at?: string
          id?: string
          price_lek?: number | null
          released_at?: string | null
          seq?: number
          status?: string
          stop?: string
          vehicle?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shared_cars_claimed_by_fkey"
            columns: ["claimed_by"]
            isOneToOne: false
            referencedRelation: "guesthouses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      merge_report_texts: {
        Args: { p_id: string; p_lang: string; p_texts: Json }
        Returns: undefined
      }
      seed_sos_demo: { Args: Record<PropertyKey, never>; Returns: undefined }
      seed_sot_demo: { Args: Record<PropertyKey, never>; Returns: undefined }
      seed_sot_extras: { Args: Record<PropertyKey, never>; Returns: undefined }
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

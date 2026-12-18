
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "audit_log": {
                  Row: {
                    "action": Database["public"]['Enums']["audit_action"],"actor_id": string,"created_at": string,"hash": string,"id": number,"prev_hash": string,"scan_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": Database["public"]['Enums']["audit_action"],"actor_id": string,"created_at": string,"hash": string,"id"?: never,"prev_hash": string,"scan_id": string
                  }
                  Update: {
                    "action"?: Database["public"]['Enums']["audit_action"],"actor_id"?: string,"created_at"?: string,"hash"?: string,"id"?: never,"prev_hash"?: string,"scan_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_log_scan_id_fkey"
      columns: ["scan_id"]
isOneToOne: false
      referencedRelation: "scans"
      referencedColumns: ["id"]
    }
                  ]
                },"cleaning_schedules": {
                  Row: {
                    "assigned_to": string,"created_at": string,"frequency": Database["public"]['Enums']["schedule_frequency"],"id": string,"is_active": boolean,"room_id": string,"updated_at": string,"weekday": number | null,"window_end": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to": string,"created_at"?: string,"frequency": Database["public"]['Enums']["schedule_frequency"],"id"?: string,"is_active"?: boolean,"room_id": string,"updated_at"?: string,"weekday"?: number | null,"window_end": string,"window_start": string
                  }
                  Update: {
                    "assigned_to"?: string,"created_at"?: string,"frequency"?: Database["public"]['Enums']["schedule_frequency"],"id"?: string,"is_active"?: boolean,"room_id"?: string,"updated_at"?: string,"weekday"?: number | null,"window_end"?: string,"window_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cleaning_schedules_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cleaning_schedules_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    }
                  ]
                },"overdue_notifications": {
                  Row: {
                    "notified_at": string,"schedule_id": string,"slot_date": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "notified_at"?: string,"schedule_id": string,"slot_date": string,"user_id": string
                  }
                  Update: {
                    "notified_at"?: string,"schedule_id"?: string,"slot_date"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "overdue_notifications_schedule_id_fkey"
      columns: ["schedule_id"]
isOneToOne: false
      referencedRelation: "cleaning_schedules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "overdue_notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"role": Database["public"]['Enums']["app_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"name": string,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_tokens": {
                  Row: {
                    "platform": string,"token": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "platform": string,"token": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "platform"?: string,"token"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tokens_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"rooms": {
                  Row: {
                    "created_at": string,"floor": number,"id": string,"is_active": boolean,"name": string,"qr_token": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"floor": number,"id"?: string,"is_active"?: boolean,"name": string,"qr_token"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"floor"?: number,"id"?: string,"is_active"?: boolean,"name"?: string,"qr_token"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"scans": {
                  Row: {
                    "checklist": NonNullable<Json>,"id": string,"photo_url": string | null,"room_id": string,"scanned_at": string,"synced_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checklist"?: NonNullable<Json>,"id": string,"photo_url"?: string | null,"room_id": string,"scanned_at": string,"synced_at"?: string,"user_id": string
                  }
                  Update: {
                    "checklist"?: NonNullable<Json>,"id"?: string,"photo_url"?: string | null,"room_id"?: string,"scanned_at"?: string,"synced_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "scans_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scans_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "attach_scan_photo":
{ Args: { "p_path": string,"p_scan_id": string }; Returns: Json
                           },
"custom_access_token_hook":
{ Args: { "event": Json }; Returns: Json
                           },
"expected_cleanings":
{ Args: { "p_from": string,"p_to": string,"p_tz"?: string }; Returns: {
              "assigned_to": string,"assignee_name": string,"floor": number,"frequency": Database["public"]['Enums']["schedule_frequency"],"room_id": string,"room_name": string,"scan_id": string,"scanned_at": string,"scanned_by": string,"schedule_id": string,"slot_date": string,"status": string,"window_end": string,"window_start": string
            }[]
                           },
"generate_qr_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_valid_checklist":
{ Args: { "items": Json }; Returns: boolean
                           },
"record_scan":
{ Args: { "p_checklist"?: Json,"p_id": string,"p_qr_token": string,"p_scanned_at": string }; Returns: Json
                           },
"register_push_token":
{ Args: { "p_platform": string,"p_token": string }; Returns: undefined
                           }
          }
          Enums: {
            "app_role": "staff"|"admin","audit_action": "scan.created"|"scan.photo_attached","schedule_frequency": "daily"|"weekdays"|"weekly"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "app_role": ["staff", "admin"],"audit_action": ["scan.created", "scan.photo_attached"],"schedule_frequency": ["daily", "weekdays", "weekly"]
          }
        }
} as const

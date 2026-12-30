
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "activity_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"after_summary": Json | null,"before_summary": Json | null,"created_at": string,"id": number,"resource_id": string,"resource_type": string,"term_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"after_summary"?: Json | null,"before_summary"?: Json | null,"created_at"?: string,"id"?: never,"resource_id": string,"resource_type": string,"term_id": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"after_summary"?: Json | null,"before_summary"?: Json | null,"created_at"?: string,"id"?: never,"resource_id"?: string,"resource_type"?: string,"term_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_logs_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"approved_council_accounts": {
                  Row: {
                    "activated_at": string | null,"activated_user_id": string | null,"created_at": string,"department_id": string | null,"email": string,"id": string,"is_active": boolean,"position_id": string | null,"registered_by": string | null,"role": Database["public"]['Enums']["member_role"],"student_no": string | null,"term_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activated_at"?: string | null,"activated_user_id"?: string | null,"created_at"?: string,"department_id"?: string | null,"email": string,"id"?: string,"is_active"?: boolean,"position_id"?: string | null,"registered_by"?: string | null,"role": Database["public"]['Enums']["member_role"],"student_no"?: string | null,"term_id": string
                  }
                  Update: {
                    "activated_at"?: string | null,"activated_user_id"?: string | null,"created_at"?: string,"department_id"?: string | null,"email"?: string,"id"?: string,"is_active"?: boolean,"position_id"?: string | null,"registered_by"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"student_no"?: string | null,"term_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "approved_council_accounts_activated_user_id_fkey"
      columns: ["activated_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approved_council_accounts_registered_by_fkey"
      columns: ["registered_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approved_council_accounts_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approved_department_same_term"
      columns: ["term_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "approved_position_same_term"
      columns: ["term_id","position_id"]
isOneToOne: false
      referencedRelation: "positions"
      referencedColumns: ["term_id","id"]
    }
                  ]
                },"card_news": {
                  Row: {
                    "created_at": string,"created_by": string,"id": string,"slides": NonNullable<Json>,"template_id": string,"term_id": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"id"?: string,"slides"?: NonNullable<Json>,"template_id": string,"term_id": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"slides"?: NonNullable<Json>,"template_id"?: string,"term_id"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "card_news_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "card_news_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "card_templates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "card_news_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"card_templates": {
                  Row: {
                    "background_color": string,"background_path": string | null,"created_at": string,"created_by": string,"font_path": string | null,"height": number,"id": string,"layouts": NonNullable<Json>,"name": string,"term_id": string,"updated_at": string,"width": number
                  }
                  ComputedFields: never
                  Insert: {
                    "background_color"?: string,"background_path"?: string | null,"created_at"?: string,"created_by": string,"font_path"?: string | null,"height"?: number,"id"?: string,"layouts"?: NonNullable<Json>,"name": string,"term_id": string,"updated_at"?: string,"width"?: number
                  }
                  Update: {
                    "background_color"?: string,"background_path"?: string | null,"created_at"?: string,"created_by"?: string,"font_path"?: string | null,"height"?: number,"id"?: string,"layouts"?: NonNullable<Json>,"name"?: string,"term_id"?: string,"updated_at"?: string,"width"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "card_templates_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "card_templates_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"council_contacts": {
                  Row: {
                    "created_at": string,"created_by": string,"department": string,"email": string,"id": string,"memo": string,"name": string,"phone": string,"position": string,"role": Database["public"]['Enums']["member_role"] | null,"student_no": string,"term_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string,"department"?: string,"email"?: string,"id"?: string,"memo"?: string,"name": string,"phone"?: string,"position"?: string,"role"?: Database["public"]['Enums']["member_role"] | null,"student_no"?: string,"term_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"department"?: string,"email"?: string,"id"?: string,"memo"?: string,"name"?: string,"phone"?: string,"position"?: string,"role"?: Database["public"]['Enums']["member_role"] | null,"student_no"?: string,"term_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "council_contacts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "council_contacts_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"dashboard_links": {
                  Row: {
                    "created_at": string,"description": string,"icon_key": string | null,"id": string,"is_active": boolean,"name": string,"sort_order": number,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string,"icon_key"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"sort_order"?: number,"url": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"icon_key"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"sort_order"?: number,"url"?: string
                  }
                  Relationships: [
                    
                  ]
                },"departments": {
                  Row: {
                    "color": string,"created_at": string,"id": string,"is_active": boolean,"is_finance": boolean,"lineage_id": string,"name": string,"sort_order": number,"term_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"is_finance"?: boolean,"lineage_id"?: string,"name": string,"sort_order"?: number,"term_id": string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"is_finance"?: boolean,"lineage_id"?: string,"name"?: string,"sort_order"?: number,"term_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "departments_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"event_access_rules": {
                  Row: {
                    "created_at": string,"department_id": string | null,"event_id": string,"granted_by": string,"id": string,"role_group": Database["public"]['Enums']["acl_role_group"] | null,"subject_type": Database["public"]['Enums']["acl_subject_type"],"term_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"department_id"?: string | null,"event_id": string,"granted_by": string,"id"?: string,"role_group"?: Database["public"]['Enums']["acl_role_group"] | null,"subject_type": Database["public"]['Enums']["acl_subject_type"],"term_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"department_id"?: string | null,"event_id"?: string,"granted_by"?: string,"id"?: string,"role_group"?: Database["public"]['Enums']["acl_role_group"] | null,"subject_type"?: Database["public"]['Enums']["acl_subject_type"],"term_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_access_department_same_term"
      columns: ["term_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "event_access_event_same_term"
      columns: ["term_id","event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "event_access_rules_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_access_rules_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"event_resources": {
                  Row: {
                    "created_at": string,"description": string,"event_id": string,"external_url": string | null,"id": string,"resource_type": Database["public"]['Enums']["event_resource_type"],"size_bytes": number | null,"storage_path": string | null,"term_id": string,"title": string,"uploaded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string,"event_id": string,"external_url"?: string | null,"id"?: string,"resource_type": Database["public"]['Enums']["event_resource_type"],"size_bytes"?: number | null,"storage_path"?: string | null,"term_id": string,"title": string,"uploaded_by": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"event_id"?: string,"external_url"?: string | null,"id"?: string,"resource_type"?: Database["public"]['Enums']["event_resource_type"],"size_bytes"?: number | null,"storage_path"?: string | null,"term_id"?: string,"title"?: string,"uploaded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_resources_event_same_term"
      columns: ["term_id","event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "event_resources_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "created_at": string,"created_by": string,"description": string,"ends_at": string | null,"id": string,"manager_id": string,"name": string,"owner_department_id": string,"starts_at": string | null,"status": Database["public"]['Enums']["event_status"],"term_id": string,"updated_at": string,"visibility_mode": Database["public"]['Enums']["event_visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"description"?: string,"ends_at"?: string | null,"id"?: string,"manager_id": string,"name": string,"owner_department_id": string,"starts_at"?: string | null,"status"?: Database["public"]['Enums']["event_status"],"term_id": string,"updated_at"?: string,"visibility_mode"?: Database["public"]['Enums']["event_visibility"]
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"description"?: string,"ends_at"?: string | null,"id"?: string,"manager_id"?: string,"name"?: string,"owner_department_id"?: string,"starts_at"?: string | null,"status"?: Database["public"]['Enums']["event_status"],"term_id"?: string,"updated_at"?: string,"visibility_mode"?: Database["public"]['Enums']["event_visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_department_same_term"
      columns: ["term_id","owner_department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "events_manager_id_fkey"
      columns: ["manager_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"finance_doc_versions": {
                  Row: {
                    "created_at": string,"doc_id": string,"file_name": string,"file_path": string,"id": string,"note": string,"review_protected": boolean,"uploaded_by": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"doc_id": string,"file_name": string,"file_path": string,"id"?: string,"note"?: string,"review_protected"?: boolean,"uploaded_by": string,"version": number
                  }
                  Update: {
                    "created_at"?: string,"doc_id"?: string,"file_name"?: string,"file_path"?: string,"id"?: string,"note"?: string,"review_protected"?: boolean,"uploaded_by"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "finance_doc_versions_doc_id_fkey"
      columns: ["doc_id"]
isOneToOne: false
      referencedRelation: "finance_docs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "finance_doc_versions_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"finance_docs": {
                  Row: {
                    "base_date": string,"created_at": string,"created_by": string,"event_category": string | null,"first_assignee_id": string | null,"form_id": string | null,"form_version_id": string | null,"id": string,"is_reference": boolean,"request_id": string | null,"review_result": string | null,"reviewed_version": number | null,"reviewer_id": string | null,"semester": string,"sensitive": boolean,"task_id": string | null,"term_id": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_date"?: string,"created_at"?: string,"created_by": string,"event_category"?: string | null,"first_assignee_id"?: string | null,"form_id"?: string | null,"form_version_id"?: string | null,"id"?: string,"is_reference"?: boolean,"request_id"?: string | null,"review_result"?: string | null,"reviewed_version"?: number | null,"reviewer_id"?: string | null,"semester": string,"sensitive"?: boolean,"task_id"?: string | null,"term_id": string,"title": string
                  }
                  Update: {
                    "base_date"?: string,"created_at"?: string,"created_by"?: string,"event_category"?: string | null,"first_assignee_id"?: string | null,"form_id"?: string | null,"form_version_id"?: string | null,"id"?: string,"is_reference"?: boolean,"request_id"?: string | null,"review_result"?: string | null,"reviewed_version"?: number | null,"reviewer_id"?: string | null,"semester"?: string,"sensitive"?: boolean,"task_id"?: string | null,"term_id"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "finance_docs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "finance_docs_first_assignee_id_fkey"
      columns: ["first_assignee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "finance_docs_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "finance_forms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "finance_docs_form_version_id_fkey"
      columns: ["form_version_id"]
isOneToOne: false
      referencedRelation: "finance_form_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "finance_docs_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "finance_docs_task_id_fkey"
      columns: ["task_id"]
isOneToOne: true
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "finance_docs_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"finance_file_cleanup": {
                  Row: {
                    "file_path": string,"term_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "file_path": string,"term_id": string
                  }
                  Update: {
                    "file_path"?: string,"term_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "finance_file_cleanup_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"finance_form_versions": {
                  Row: {
                    "created_at": string,"file_name": string,"file_path": string,"form_id": string,"id": string,"uploaded_by": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"file_name": string,"file_path": string,"form_id": string,"id"?: string,"uploaded_by": string,"version": number
                  }
                  Update: {
                    "created_at"?: string,"file_name"?: string,"file_path"?: string,"form_id"?: string,"id"?: string,"uploaded_by"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "finance_form_versions_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "finance_forms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "finance_form_versions_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"finance_forms": {
                  Row: {
                    "created_at": string,"created_by": string,"description": string,"id": string,"name": string,"sensitive": boolean,"term_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"description"?: string,"id"?: string,"name": string,"sensitive"?: boolean,"term_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"description"?: string,"id"?: string,"name"?: string,"sensitive"?: boolean,"term_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "finance_forms_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "finance_forms_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"meeting_access_rules": {
                  Row: {
                    "created_at": string,"department_id": string | null,"granted_by": string,"id": string,"meeting_id": string,"role_group": Database["public"]['Enums']["acl_role_group"] | null,"subject_type": Database["public"]['Enums']["acl_subject_type"],"term_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"department_id"?: string | null,"granted_by": string,"id"?: string,"meeting_id": string,"role_group"?: Database["public"]['Enums']["acl_role_group"] | null,"subject_type": Database["public"]['Enums']["acl_subject_type"],"term_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"department_id"?: string | null,"granted_by"?: string,"id"?: string,"meeting_id"?: string,"role_group"?: Database["public"]['Enums']["acl_role_group"] | null,"subject_type"?: Database["public"]['Enums']["acl_subject_type"],"term_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_access_department_same_term"
      columns: ["term_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "meeting_access_meeting_same_term"
      columns: ["term_id","meeting_id"]
isOneToOne: false
      referencedRelation: "meeting_minutes"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "meeting_access_rules_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_access_rules_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"meeting_crdt_snapshots": {
                  Row: {
                    "created_at": string,"id": string,"last_sequence_no": number,"meeting_id": string,"snapshot_version": number,"state_bytes": string,"state_vector": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"last_sequence_no": number,"meeting_id": string,"snapshot_version": number,"state_bytes": string,"state_vector": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"last_sequence_no"?: number,"meeting_id"?: string,"snapshot_version"?: number,"state_bytes"?: string,"state_vector"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_crdt_snapshots_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "meeting_minutes"
      referencedColumns: ["id"]
    }
                  ]
                },"meeting_crdt_updates": {
                  Row: {
                    "actor_id": string,"client_update_id": string,"created_at": string,"id": number,"meeting_id": string,"sequence_no": number,"update_bytes": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"client_update_id": string,"created_at"?: string,"id"?: never,"meeting_id": string,"sequence_no": number,"update_bytes": string
                  }
                  Update: {
                    "actor_id"?: string,"client_update_id"?: string,"created_at"?: string,"id"?: never,"meeting_id"?: string,"sequence_no"?: number,"update_bytes"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_crdt_updates_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_crdt_updates_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "meeting_minutes"
      referencedColumns: ["id"]
    }
                  ]
                },"meeting_editors": {
                  Row: {
                    "created_at": string,"granted_by": string,"meeting_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_by": string,"meeting_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"granted_by"?: string,"meeting_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_editors_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_editors_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "meeting_minutes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_editors_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"meeting_minutes": {
                  Row: {
                    "author_id": string,"category": string,"confirmed_at": string | null,"confirmed_by": string | null,"crdt_seq": number,"created_at": string,"created_by": string,"event_id": string | null,"guide_department_id": string | null,"id": string,"is_council_guide": boolean,"kind": string,"meeting_at": string,"status": Database["public"]['Enums']["meeting_status"],"tags": (string)[],"template_id": string | null,"term_id": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"category"?: string,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"crdt_seq"?: number,"created_at"?: string,"created_by": string,"event_id"?: string | null,"guide_department_id"?: string | null,"id"?: string,"is_council_guide"?: boolean,"kind"?: string,"meeting_at": string,"status"?: Database["public"]['Enums']["meeting_status"],"tags"?: (string)[],"template_id"?: string | null,"term_id": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string,"category"?: string,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"crdt_seq"?: number,"created_at"?: string,"created_by"?: string,"event_id"?: string | null,"guide_department_id"?: string | null,"id"?: string,"is_council_guide"?: boolean,"kind"?: string,"meeting_at"?: string,"status"?: Database["public"]['Enums']["meeting_status"],"tags"?: (string)[],"template_id"?: string | null,"term_id"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_minutes_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_minutes_confirmed_by_fkey"
      columns: ["confirmed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_minutes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_minutes_event_same_term"
      columns: ["term_id","event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "meeting_minutes_guide_department"
      columns: ["term_id","guide_department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "meeting_minutes_template_same_term"
      columns: ["term_id","template_id"]
isOneToOne: false
      referencedRelation: "meeting_templates"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "meeting_minutes_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"meeting_templates": {
                  Row: {
                    "blocks": NonNullable<Json>,"created_at": string,"created_by": string,"id": string,"is_active": boolean,"name": string,"term_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocks"?: NonNullable<Json>,"created_at"?: string,"created_by": string,"id"?: string,"is_active"?: boolean,"name": string,"term_id": string,"updated_at"?: string
                  }
                  Update: {
                    "blocks"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"term_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_templates_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_templates_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"member_notes": {
                  Row: {
                    "membership_id": string,"memo": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "membership_id": string,"memo"?: string,"updated_at"?: string
                  }
                  Update: {
                    "membership_id"?: string,"memo"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_notes_membership_id_fkey"
      columns: ["membership_id"]
isOneToOne: true
      referencedRelation: "memberships"
      referencedColumns: ["id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "approved_account_id": string | null,"department_id": string | null,"id": string,"is_active": boolean,"joined_at": string,"left_at": string | null,"position_id": string | null,"role": Database["public"]['Enums']["member_role"],"term_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_account_id"?: string | null,"department_id"?: string | null,"id"?: string,"is_active"?: boolean,"joined_at"?: string,"left_at"?: string | null,"position_id"?: string | null,"role": Database["public"]['Enums']["member_role"],"term_id": string,"user_id": string
                  }
                  Update: {
                    "approved_account_id"?: string | null,"department_id"?: string | null,"id"?: string,"is_active"?: boolean,"joined_at"?: string,"left_at"?: string | null,"position_id"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"term_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_approved_same_term"
      columns: ["term_id","approved_account_id"]
isOneToOne: false
      referencedRelation: "approved_council_accounts"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "memberships_department_same_term"
      columns: ["term_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "memberships_position_same_term"
      columns: ["term_id","position_id"]
isOneToOne: false
      referencedRelation: "positions"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "memberships_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"id": string,"kind": string,"read_at": string | null,"suggestion_id": string | null,"task_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": string,"read_at"?: string | null,"suggestion_id"?: string | null,"task_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: string,"read_at"?: string | null,"suggestion_id"?: string | null,"task_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_suggestion_id_fkey"
      columns: ["suggestion_id"]
isOneToOne: false
      referencedRelation: "suggestions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"photo_images": {
                  Row: {
                    "object_path": string,"position": number,"post_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "object_path": string,"position": number,"post_id": string
                  }
                  Update: {
                    "object_path"?: string,"position"?: number,"post_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "photo_images_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "photo_posts"
      referencedColumns: ["id"]
    }
                  ]
                },"photo_posts": {
                  Row: {
                    "body": NonNullable<Json>,"created_at": string,"created_by": string,"deleted_at": string | null,"description": string,"id": string,"revision": number,"tags": (string)[],"term_id": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": NonNullable<Json>,"created_at"?: string,"created_by": string,"deleted_at"?: string | null,"description"?: string,"id": string,"revision"?: number,"tags"?: (string)[],"term_id": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"description"?: string,"id"?: string,"revision"?: number,"tags"?: (string)[],"term_id"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "photo_posts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "photo_posts_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"positions": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"name": string,"sort_order": number,"term_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"sort_order"?: number,"term_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"sort_order"?: number,"term_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "positions_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_private": {
                  Row: {
                    "consent_version": string,"consented_at": string,"phone": string | null,"student_no": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_version": string,"consented_at"?: string,"phone"?: string | null,"student_no": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "consent_version"?: string,"consented_at"?: string,"phone"?: string | null,"student_no"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_private_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"email": string,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"email": string,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"email"?: string,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recruitment_answers": {
                  Row: {
                    "answer": string,"application_id": string,"question_id": string,"question_label": string,"recruitment_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer": string,"application_id": string,"question_id": string,"question_label": string,"recruitment_id": string
                  }
                  Update: {
                    "answer"?: string,"application_id"?: string,"question_id"?: string,"question_label"?: string,"recruitment_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recruitment_answers_application"
      columns: ["recruitment_id","application_id"]
isOneToOne: false
      referencedRelation: "recruitment_applications"
      referencedColumns: ["recruitment_id","id"]
    },{
      foreignKeyName: "recruitment_answers_question"
      columns: ["recruitment_id","question_id"]
isOneToOne: false
      referencedRelation: "recruitment_questions"
      referencedColumns: ["recruitment_id","id"]
    }
                  ]
                },"recruitment_applications": {
                  Row: {
                    "email": string,"follows_login_info": boolean,"id": string,"name": string,"phone": string,"recruitment_id": string,"status": string,"student_no": string,"submitted_at": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "email": string,"follows_login_info"?: boolean,"id"?: string,"name": string,"phone": string,"recruitment_id": string,"status"?: string,"student_no": string,"submitted_at"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "email"?: string,"follows_login_info"?: boolean,"id"?: string,"name"?: string,"phone"?: string,"recruitment_id"?: string,"status"?: string,"student_no"?: string,"submitted_at"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "recruitment_applications_recruitment_id_fkey"
      columns: ["recruitment_id"]
isOneToOne: false
      referencedRelation: "recruitments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recruitment_applications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"recruitment_choices": {
                  Row: {
                    "application_id": string,"department_id": string,"priority": number,"recruitment_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"department_id": string,"priority": number,"recruitment_id": string
                  }
                  Update: {
                    "application_id"?: string,"department_id"?: string,"priority"?: number,"recruitment_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recruitment_choices_application"
      columns: ["recruitment_id","application_id"]
isOneToOne: false
      referencedRelation: "recruitment_applications"
      referencedColumns: ["recruitment_id","id"]
    },{
      foreignKeyName: "recruitment_choices_department"
      columns: ["recruitment_id","department_id"]
isOneToOne: false
      referencedRelation: "recruitment_departments"
      referencedColumns: ["recruitment_id","id"]
    }
                  ]
                },"recruitment_departments": {
                  Row: {
                    "department_lineage_id": string | null,"description": string,"id": string,"name": string,"recruitment_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "department_lineage_id"?: string | null,"description"?: string,"id"?: string,"name": string,"recruitment_id": string,"sort_order"?: number
                  }
                  Update: {
                    "department_lineage_id"?: string | null,"description"?: string,"id"?: string,"name"?: string,"recruitment_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "recruitment_departments_recruitment_id_fkey"
      columns: ["recruitment_id"]
isOneToOne: false
      referencedRelation: "recruitments"
      referencedColumns: ["id"]
    }
                  ]
                },"recruitment_interview_notes": {
                  Row: {
                    "application_id": string,"body": string,"interviewer_id": string,"question_id": string,"recruitment_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"body": string,"interviewer_id": string,"question_id": string,"recruitment_id": string,"updated_at"?: string
                  }
                  Update: {
                    "application_id"?: string,"body"?: string,"interviewer_id"?: string,"question_id"?: string,"recruitment_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recruitment_interview_notes_application"
      columns: ["recruitment_id","application_id"]
isOneToOne: false
      referencedRelation: "recruitment_applications"
      referencedColumns: ["recruitment_id","id"]
    },{
      foreignKeyName: "recruitment_interview_notes_interviewer_id_fkey"
      columns: ["interviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recruitment_interview_notes_question"
      columns: ["recruitment_id","question_id"]
isOneToOne: false
      referencedRelation: "recruitment_interview_questions"
      referencedColumns: ["recruitment_id","id"]
    }
                  ]
                },"recruitment_interview_questions": {
                  Row: {
                    "application_id": string | null,"created_at": string,"department_id": string | null,"id": string,"label": string,"recruitment_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id"?: string | null,"created_at"?: string,"department_id"?: string | null,"id"?: string,"label": string,"recruitment_id": string,"sort_order"?: number
                  }
                  Update: {
                    "application_id"?: string | null,"created_at"?: string,"department_id"?: string | null,"id"?: string,"label"?: string,"recruitment_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "recruitment_interview_questions_application"
      columns: ["recruitment_id","application_id"]
isOneToOne: false
      referencedRelation: "recruitment_applications"
      referencedColumns: ["recruitment_id","id"]
    },{
      foreignKeyName: "recruitment_interview_questions_department"
      columns: ["recruitment_id","department_id"]
isOneToOne: false
      referencedRelation: "recruitment_departments"
      referencedColumns: ["recruitment_id","id"]
    },{
      foreignKeyName: "recruitment_interview_questions_recruitment_id_fkey"
      columns: ["recruitment_id"]
isOneToOne: false
      referencedRelation: "recruitments"
      referencedColumns: ["id"]
    }
                  ]
                },"recruitment_interviews": {
                  Row: {
                    "application_id": string,"done_at": string | null,"location": string,"recruitment_id": string,"scheduled_at": string | null,"updated_at": string,"updated_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"done_at"?: string | null,"location"?: string,"recruitment_id": string,"scheduled_at"?: string | null,"updated_at"?: string,"updated_by": string
                  }
                  Update: {
                    "application_id"?: string,"done_at"?: string | null,"location"?: string,"recruitment_id"?: string,"scheduled_at"?: string | null,"updated_at"?: string,"updated_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recruitment_interviews_application"
      columns: ["recruitment_id","application_id"]
isOneToOne: false
      referencedRelation: "recruitment_applications"
      referencedColumns: ["recruitment_id","id"]
    },{
      foreignKeyName: "recruitment_interviews_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"recruitment_questions": {
                  Row: {
                    "description": string,"id": string,"kind": Database["public"]['Enums']["recruitment_question_kind"],"label": string,"max_length": number,"options": (string)[],"recruitment_id": string,"required": boolean,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["recruitment_question_kind"],"label": string,"max_length"?: number,"options"?: (string)[],"recruitment_id": string,"required"?: boolean,"sort_order"?: number
                  }
                  Update: {
                    "description"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["recruitment_question_kind"],"label"?: string,"max_length"?: number,"options"?: (string)[],"recruitment_id"?: string,"required"?: boolean,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "recruitment_questions_recruitment_id_fkey"
      columns: ["recruitment_id"]
isOneToOne: false
      referencedRelation: "recruitments"
      referencedColumns: ["id"]
    }
                  ]
                },"recruitment_results": {
                  Row: {
                    "application_id": string,"decided_at": string,"decided_by": string,"department_id": string | null,"recruitment_id": string,"result": Database["public"]['Enums']["recruitment_result"]
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"decided_at"?: string,"decided_by": string,"department_id"?: string | null,"recruitment_id": string,"result": Database["public"]['Enums']["recruitment_result"]
                  }
                  Update: {
                    "application_id"?: string,"decided_at"?: string,"decided_by"?: string,"department_id"?: string | null,"recruitment_id"?: string,"result"?: Database["public"]['Enums']["recruitment_result"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "recruitment_results_application"
      columns: ["recruitment_id","application_id"]
isOneToOne: false
      referencedRelation: "recruitment_applications"
      referencedColumns: ["recruitment_id","id"]
    },{
      foreignKeyName: "recruitment_results_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recruitment_results_department_fk"
      columns: ["recruitment_id","department_id"]
isOneToOne: false
      referencedRelation: "recruitment_departments"
      referencedColumns: ["recruitment_id","id"]
    }
                  ]
                },"recruitment_reviews": {
                  Row: {
                    "application_id": string,"author_id": string,"body": string,"created_at": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"author_id": string,"body": string,"created_at"?: string,"id"?: string
                  }
                  Update: {
                    "application_id"?: string,"author_id"?: string,"body"?: string,"created_at"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recruitment_reviews_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "recruitment_applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recruitment_reviews_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"recruitment_viewers": {
                  Row: {
                    "granted_at": string,"granted_by": string,"recruitment_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "granted_at"?: string,"granted_by": string,"recruitment_id": string,"user_id": string
                  }
                  Update: {
                    "granted_at"?: string,"granted_by"?: string,"recruitment_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recruitment_viewers_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recruitment_viewers_recruitment_id_fkey"
      columns: ["recruitment_id"]
isOneToOne: false
      referencedRelation: "recruitments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recruitment_viewers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"recruitments": {
                  Row: {
                    "created_at": string,"created_by": string,"description": string,"ended_at": string | null,"ends_at": string,"id": string,"results_published_at": string | null,"starts_at": string,"status": Database["public"]['Enums']["recruitment_status"],"term_id": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"description"?: string,"ended_at"?: string | null,"ends_at": string,"id"?: string,"results_published_at"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["recruitment_status"],"term_id": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"description"?: string,"ended_at"?: string | null,"ends_at"?: string,"id"?: string,"results_published_at"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["recruitment_status"],"term_id"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recruitments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recruitments_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"schedules": {
                  Row: {
                    "audience": string,"color": string,"created_at": string,"created_by": string,"department_id": string | null,"department_ids": (string)[],"description": string,"end_date": string | null,"ends_at": string | null,"event_id": string | null,"id": string,"is_all_day": boolean,"location": string,"start_date": string | null,"starts_at": string | null,"term_id": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: string,"color"?: string,"created_at"?: string,"created_by": string,"department_id"?: string | null,"department_ids"?: (string)[],"description"?: string,"end_date"?: string | null,"ends_at"?: string | null,"event_id"?: string | null,"id"?: string,"is_all_day": boolean,"location"?: string,"start_date"?: string | null,"starts_at"?: string | null,"term_id": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "audience"?: string,"color"?: string,"created_at"?: string,"created_by"?: string,"department_id"?: string | null,"department_ids"?: (string)[],"description"?: string,"end_date"?: string | null,"ends_at"?: string | null,"event_id"?: string | null,"id"?: string,"is_all_day"?: boolean,"location"?: string,"start_date"?: string | null,"starts_at"?: string | null,"term_id"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "schedules_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "schedules_department"
      columns: ["term_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "schedules_event_same_term"
      columns: ["term_id","event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "schedules_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"site_settings": {
                  Row: {
                    "brand_color": string,"council_generation": number | null,"council_name": string,"id": boolean,"logo_path": string | null,"task_due_soon_days": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_color"?: string,"council_generation"?: number | null,"council_name"?: string,"id"?: boolean,"logo_path"?: string | null,"task_due_soon_days"?: number,"updated_at"?: string
                  }
                  Update: {
                    "brand_color"?: string,"council_generation"?: number | null,"council_name"?: string,"id"?: boolean,"logo_path"?: string | null,"task_due_soon_days"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"suggestion_authors": {
                  Row: {
                    "author_user_id": string,"request_id": string,"suggestion_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_user_id": string,"request_id": string,"suggestion_id": string
                  }
                  Update: {
                    "author_user_id"?: string,"request_id"?: string,"suggestion_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "suggestion_authors_author_user_id_fkey"
      columns: ["author_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suggestion_authors_suggestion_id_fkey"
      columns: ["suggestion_id"]
isOneToOne: true
      referencedRelation: "suggestions"
      referencedColumns: ["id"]
    }
                  ]
                },"suggestion_messages": {
                  Row: {
                    "approved_at": string | null,"approved_by": string | null,"body": string,"created_at": string,"id": string,"message_type": Database["public"]['Enums']["suggestion_message_type"],"suggestion_id": string,"updated_at": string | null,"writer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"body": string,"created_at"?: string,"id"?: string,"message_type": Database["public"]['Enums']["suggestion_message_type"],"suggestion_id": string,"updated_at"?: string | null,"writer_id": string
                  }
                  Update: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"message_type"?: Database["public"]['Enums']["suggestion_message_type"],"suggestion_id"?: string,"updated_at"?: string | null,"writer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "suggestion_messages_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suggestion_messages_suggestion_id_fkey"
      columns: ["suggestion_id"]
isOneToOne: false
      referencedRelation: "suggestions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suggestion_messages_writer_id_fkey"
      columns: ["writer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"suggestions": {
                  Row: {
                    "assigned_department_id": string | null,"assigned_user_id": string | null,"content": string,"created_at": string,"id": string,"previous_department_name": string | null,"resolved_at": string | null,"status": Database["public"]['Enums']["suggestion_status"],"term_id": string,"title": string,"updated_at": string,"visibility": string,"withdrawn_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_department_id"?: string | null,"assigned_user_id"?: string | null,"content": string,"created_at"?: string,"id"?: string,"previous_department_name"?: string | null,"resolved_at"?: string | null,"status"?: Database["public"]['Enums']["suggestion_status"],"term_id": string,"title": string,"updated_at"?: string,"visibility"?: string,"withdrawn_at"?: string | null
                  }
                  Update: {
                    "assigned_department_id"?: string | null,"assigned_user_id"?: string | null,"content"?: string,"created_at"?: string,"id"?: string,"previous_department_name"?: string | null,"resolved_at"?: string | null,"status"?: Database["public"]['Enums']["suggestion_status"],"term_id"?: string,"title"?: string,"updated_at"?: string,"visibility"?: string,"withdrawn_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "suggestions_assigned_user_id_fkey"
      columns: ["assigned_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suggestions_department_same_term"
      columns: ["term_id","assigned_department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "suggestions_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"task_access_rules": {
                  Row: {
                    "created_at": string,"department_id": string | null,"granted_by": string,"id": string,"role_group": Database["public"]['Enums']["acl_role_group"] | null,"subject_type": Database["public"]['Enums']["acl_subject_type"],"task_id": string,"term_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"department_id"?: string | null,"granted_by": string,"id"?: string,"role_group"?: Database["public"]['Enums']["acl_role_group"] | null,"subject_type": Database["public"]['Enums']["acl_subject_type"],"task_id": string,"term_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"department_id"?: string | null,"granted_by"?: string,"id"?: string,"role_group"?: Database["public"]['Enums']["acl_role_group"] | null,"subject_type"?: Database["public"]['Enums']["acl_subject_type"],"task_id"?: string,"term_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_access_department_same_term"
      columns: ["term_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "task_access_rules_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_access_rules_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_access_task_same_term"
      columns: ["term_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["term_id","id"]
    }
                  ]
                },"task_assignees": {
                  Row: {
                    "task_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "task_id": string,"user_id": string
                  }
                  Update: {
                    "task_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_assignees_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_assignees_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "archived_at": string | null,"archived_by": string | null,"assignee_id": string | null,"completed_at": string | null,"created_at": string,"creator_id": string,"department_id": string | null,"description": string,"due_date": string | null,"id": string,"manager_id": string,"page_id": string | null,"priority": Database["public"]['Enums']["task_priority"],"start_date": string | null,"status": Database["public"]['Enums']["task_status"],"term_id": string,"title": string,"updated_at": string,"visibility_mode": Database["public"]['Enums']["visibility_mode"]
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"archived_by"?: string | null,"assignee_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"creator_id": string,"department_id"?: string | null,"description"?: string,"due_date"?: string | null,"id"?: string,"manager_id": string,"page_id"?: string | null,"priority"?: Database["public"]['Enums']["task_priority"],"start_date"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"term_id": string,"title": string,"updated_at"?: string,"visibility_mode"?: Database["public"]['Enums']["visibility_mode"]
                  }
                  Update: {
                    "archived_at"?: string | null,"archived_by"?: string | null,"assignee_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"creator_id"?: string,"department_id"?: string | null,"description"?: string,"due_date"?: string | null,"id"?: string,"manager_id"?: string,"page_id"?: string | null,"priority"?: Database["public"]['Enums']["task_priority"],"start_date"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"term_id"?: string,"title"?: string,"updated_at"?: string,"visibility_mode"?: Database["public"]['Enums']["visibility_mode"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_archived_by_fkey"
      columns: ["archived_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_assignee_id_fkey"
      columns: ["assignee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_department_same_term"
      columns: ["term_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["term_id","id"]
    },{
      foreignKeyName: "tasks_manager_id_fkey"
      columns: ["manager_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_page_id_fkey"
      columns: ["page_id"]
isOneToOne: true
      referencedRelation: "meeting_minutes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"term_transition_approvals": {
                  Row: {
                    "approved_at": string,"term_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string,"term_id": string,"user_id": string
                  }
                  Update: {
                    "approved_at"?: string,"term_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "term_transition_approvals_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "term_transition_approvals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"term_transitions": {
                  Row: {
                    "created_at": string,"from_generation": number | null,"from_term_id": string,"id": string,"moved_suggestions": number,"to_generation": number | null,"to_term_id": string,"transitioned_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"from_generation"?: number | null,"from_term_id": string,"id"?: string,"moved_suggestions": number,"to_generation"?: number | null,"to_term_id": string,"transitioned_by": string
                  }
                  Update: {
                    "created_at"?: string,"from_generation"?: number | null,"from_term_id"?: string,"id"?: string,"moved_suggestions"?: number,"to_generation"?: number | null,"to_term_id"?: string,"transitioned_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "term_transitions_from_term_id_fkey"
      columns: ["from_term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "term_transitions_to_term_id_fkey"
      columns: ["to_term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "term_transitions_transitioned_by_fkey"
      columns: ["transitioned_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"terms": {
                  Row: {
                    "created_at": string,"ends_on": string | null,"generation": number | null,"id": string,"name": string,"starts_on": string | null,"status": Database["public"]['Enums']["term_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ends_on"?: string | null,"generation"?: number | null,"id"?: string,"name": string,"starts_on"?: string | null,"status"?: Database["public"]['Enums']["term_status"]
                  }
                  Update: {
                    "created_at"?: string,"ends_on"?: string | null,"generation"?: number | null,"id"?: string,"name"?: string,"starts_on"?: string | null,"status"?: Database["public"]['Enums']["term_status"]
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "activate_membership":
{ Args: Record<PropertyKey, never>; Returns: {
              "approved_account_id": string | null,
"department_id": string | null,
"id": string,
"is_active": boolean,
"joined_at": string,
"left_at": string | null,
"position_id": string | null,
"role": Database["public"]['Enums']["member_role"],
"term_id": string,
"user_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "memberships"
        isOneToOne: false
        isSetofReturn: true
      } },
"add_event_access_rule":
{ Args: { "p_department_id"?: string,"p_event_id": string,"p_role_group"?: Database["public"]['Enums']["acl_role_group"],"p_subject_type": Database["public"]['Enums']["acl_subject_type"],"p_user_id"?: string }; Returns: {
              "created_at": string,
"department_id": string | null,
"event_id": string,
"granted_by": string,
"id": string,
"role_group": Database["public"]['Enums']["acl_role_group"] | null,
"subject_type": Database["public"]['Enums']["acl_subject_type"],
"term_id": string,
"user_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "event_access_rules"
        isOneToOne: true
        isSetofReturn: false
      } },
"add_event_link":
{ Args: { "p_description"?: string,"p_event_id": string,"p_title": string,"p_url": string }; Returns: {
              "created_at": string,
"description": string,
"event_id": string,
"external_url": string | null,
"id": string,
"resource_type": Database["public"]['Enums']["event_resource_type"],
"size_bytes": number | null,
"storage_path": string | null,
"term_id": string,
"title": string,
"uploaded_by": string
            }
                          SetofOptions: {
        from: "*"
        to: "event_resources"
        isOneToOne: true
        isSetofReturn: false
      } },
"add_finance_doc_version":
{ Args: { "p_doc_id": string,"p_file_name": string,"p_file_path": string,"p_note": string }; Returns: number
                           },
"add_meeting_editor":
{ Args: { "p_meeting_id": string,"p_user_id": string }; Returns: undefined
                           },
"add_next_executive":
{ Args: { "p_email": string }; Returns: string
                           },
"add_past_term":
{ Args: { "p_generation": number,"p_name": string }; Returns: string
                           },
"add_recruitment_application":
{ Args: { "p_answers"?: Json,"p_choices": (string)[],"p_email": string,"p_name": string,"p_phone": string,"p_recruitment_id": string,"p_student_no": string }; Returns: string
                           },
"add_recruitment_review":
{ Args: { "p_application_id": string,"p_body": string }; Returns: string
                           },
"add_recruitment_viewer":
{ Args: { "p_email": string,"p_recruitment_id": string }; Returns: undefined
                           },
"add_suggestion_message":
{ Args: { "p_body": string,"p_suggestion_id": string,"p_type": Database["public"]['Enums']["suggestion_message_type"] }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"body": string,
"created_at": string,
"id": string,
"message_type": Database["public"]['Enums']["suggestion_message_type"],
"suggestion_id": string,
"updated_at": string | null,
"writer_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "suggestion_messages"
        isOneToOne: true
        isSetofReturn: false
      } },
"add_task_access_rule":
{ Args: { "p_department_id"?: string,"p_role_group"?: Database["public"]['Enums']["acl_role_group"],"p_subject_type": Database["public"]['Enums']["acl_subject_type"],"p_task_id": string,"p_user_id"?: string }; Returns: {
              "created_at": string,
"department_id": string | null,
"granted_by": string,
"id": string,
"role_group": Database["public"]['Enums']["acl_role_group"] | null,
"subject_type": Database["public"]['Enums']["acl_subject_type"],
"task_id": string,
"term_id": string,
"user_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "task_access_rules"
        isOneToOne: true
        isSetofReturn: false
      } },
"approve_suggestion_message":
{ Args: { "p_message_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"body": string,
"created_at": string,
"id": string,
"message_type": Database["public"]['Enums']["suggestion_message_type"],
"suggestion_id": string,
"updated_at": string | null,
"writer_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "suggestion_messages"
        isOneToOne: true
        isSetofReturn: false
      } },
"archive_task":
{ Args: { "p_task_id": string }; Returns: {
              "archived_at": string | null,
"archived_by": string | null,
"assignee_id": string | null,
"completed_at": string | null,
"created_at": string,
"creator_id": string,
"department_id": string | null,
"description": string,
"due_date": string | null,
"id": string,
"manager_id": string,
"page_id": string | null,
"priority": Database["public"]['Enums']["task_priority"],
"start_date": string | null,
"status": Database["public"]['Enums']["task_status"],
"term_id": string,
"title": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["visibility_mode"]
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"assign_finance_doc":
{ Args: { "p_assignee_id": string,"p_doc_id": string }; Returns: undefined
                           },
"assign_suggestion":
{ Args: { "p_department_id": string,"p_suggestion_id": string,"p_user_id": string }; Returns: undefined
                           },
"cancel_approved_account":
{ Args: { "p_account_id": string }; Returns: {
              "activated_at": string | null,
"activated_user_id": string | null,
"created_at": string,
"department_id": string | null,
"email": string,
"id": string,
"is_active": boolean,
"position_id": string | null,
"registered_by": string | null,
"role": Database["public"]['Enums']["member_role"],
"student_no": string | null,
"term_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "approved_council_accounts"
        isOneToOne: true
        isSetofReturn: false
      } },
"cancel_next_term":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"change_event_status":
{ Args: { "p_event_id": string,"p_status": Database["public"]['Enums']["event_status"] }; Returns: {
              "created_at": string,
"created_by": string,
"description": string,
"ends_at": string | null,
"id": string,
"manager_id": string,
"name": string,
"owner_department_id": string,
"starts_at": string | null,
"status": Database["public"]['Enums']["event_status"],
"term_id": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["event_visibility"]
            }
                          SetofOptions: {
        from: "*"
        to: "events"
        isOneToOne: true
        isSetofReturn: false
      } },
"change_meeting_status":
{ Args: { "p_meeting_id": string,"p_reason"?: string,"p_status": Database["public"]['Enums']["meeting_status"] }; Returns: {
              "author_id": string,
"category": string,
"confirmed_at": string | null,
"confirmed_by": string | null,
"crdt_seq": number,
"created_at": string,
"created_by": string,
"event_id": string | null,
"guide_department_id": string | null,
"id": string,
"is_council_guide": boolean,
"kind": string,
"meeting_at": string,
"status": Database["public"]['Enums']["meeting_status"],
"tags": (string)[],
"template_id": string | null,
"term_id": string,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "meeting_minutes"
        isOneToOne: true
        isSetofReturn: false
      } },
"change_member_role":
{ Args: { "p_department_id"?: string,"p_membership_id": string,"p_position_id"?: string,"p_role": Database["public"]['Enums']["member_role"] }; Returns: {
              "approved_account_id": string | null,
"department_id": string | null,
"id": string,
"is_active": boolean,
"joined_at": string,
"left_at": string | null,
"position_id": string | null,
"role": Database["public"]['Enums']["member_role"],
"term_id": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "memberships"
        isOneToOne: true
        isSetofReturn: false
      } },
"change_suggestion_status":
{ Args: { "p_status": Database["public"]['Enums']["suggestion_status"],"p_suggestion_id": string }; Returns: undefined
                           },
"change_task_status":
{ Args: { "p_status": Database["public"]['Enums']["task_status"],"p_task_id": string }; Returns: {
              "archived_at": string | null,
"archived_by": string | null,
"assignee_id": string | null,
"completed_at": string | null,
"created_at": string,
"creator_id": string,
"department_id": string | null,
"description": string,
"due_date": string | null,
"id": string,
"manager_id": string,
"page_id": string | null,
"priority": Database["public"]['Enums']["task_priority"],
"start_date": string | null,
"status": Database["public"]['Enums']["task_status"],
"term_id": string,
"title": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["visibility_mode"]
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"confirm_meeting":
{ Args: { "p_last_sequence_no": number,"p_meeting_id": string,"p_state": string,"p_state_vector": string }; Returns: {
              "author_id": string,
"category": string,
"confirmed_at": string | null,
"confirmed_by": string | null,
"crdt_seq": number,
"created_at": string,
"created_by": string,
"event_id": string | null,
"guide_department_id": string | null,
"id": string,
"is_council_guide": boolean,
"kind": string,
"meeting_at": string,
"status": Database["public"]['Enums']["meeting_status"],
"tags": (string)[],
"template_id": string | null,
"term_id": string,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "meeting_minutes"
        isOneToOne: true
        isSetofReturn: false
      } },
"council_org_chart":
{ Args: Record<PropertyKey, never>; Returns: {
              "department_name": string,"department_sort": number,"name": string,"position_name": string,"position_sort": number,"role": Database["public"]['Enums']["member_role"]
            }[]
                           },
"create_council_guide":
{ Args: { "p_state": string,"p_state_vector": string,"p_tags": (string)[],"p_term_id": string,"p_title": string }; Returns: string
                           },
"create_dashboard_link":
{ Args: { "p_description"?: string,"p_name": string,"p_sort_order"?: number,"p_url": string }; Returns: {
              "created_at": string,
"description": string,
"icon_key": string | null,
"id": string,
"is_active": boolean,
"name": string,
"sort_order": number,
"url": string
            }
                          SetofOptions: {
        from: "*"
        to: "dashboard_links"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_department":
{ Args: { "p_name": string,"p_sort_order"?: number,"p_term_id": string }; Returns: {
              "color": string,
"created_at": string,
"id": string,
"is_active": boolean,
"is_finance": boolean,
"lineage_id": string,
"name": string,
"sort_order": number,
"term_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "departments"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_event":
{ Args: { "p_description"?: string,"p_ends_at"?: string,"p_name": string,"p_owner_department_id": string,"p_starts_at"?: string,"p_term_id": string,"p_visibility_mode"?: Database["public"]['Enums']["event_visibility"] }; Returns: {
              "created_at": string,
"created_by": string,
"description": string,
"ends_at": string | null,
"id": string,
"manager_id": string,
"name": string,
"owner_department_id": string,
"starts_at": string | null,
"status": Database["public"]['Enums']["event_status"],
"term_id": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["event_visibility"]
            }
                          SetofOptions: {
        from: "*"
        to: "events"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_finance_doc":
{ Args: { "p_assignee_id": string,"p_base_date": string,"p_form_id": string,"p_request_id": string,"p_semester": string,"p_title": string }; Returns: string
                           },
"create_finance_doc_with_event":
{ Args: { "p_assignee_id": string,"p_base_date": string,"p_event_category": string,"p_form_id": string,"p_request_id": string,"p_semester": string,"p_title": string }; Returns: string
                           },
"create_guide":
{ Args: { "p_department_id": string,"p_state": string,"p_state_vector": string,"p_tags": (string)[],"p_title": string }; Returns: string
                           },
"create_meeting":
{ Args: { "p_author_id": string,"p_department_ids": (string)[],"p_editor_ids": (string)[],"p_event_id"?: string,"p_meeting_at": string,"p_scope": string,"p_state": string,"p_state_vector": string,"p_template_id"?: string,"p_term_id": string,"p_title": string }; Returns: {
              "author_id": string,
"category": string,
"confirmed_at": string | null,
"confirmed_by": string | null,
"crdt_seq": number,
"created_at": string,
"created_by": string,
"event_id": string | null,
"guide_department_id": string | null,
"id": string,
"is_council_guide": boolean,
"kind": string,
"meeting_at": string,
"status": Database["public"]['Enums']["meeting_status"],
"tags": (string)[],
"template_id": string | null,
"term_id": string,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "meeting_minutes"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_meeting_template":
{ Args: { "p_blocks": Json,"p_name": string,"p_term_id": string }; Returns: {
              "blocks": NonNullable<Json>,
"created_at": string,
"created_by": string,
"id": string,
"is_active": boolean,
"name": string,
"term_id": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "meeting_templates"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_page":
{ Args: { "p_department_ids"?: (string)[],"p_scope"?: string,"p_state": string,"p_state_vector": string,"p_tags"?: (string)[],"p_term_id": string,"p_title": string,"p_user_ids"?: (string)[] }; Returns: {
              "author_id": string,
"category": string,
"confirmed_at": string | null,
"confirmed_by": string | null,
"crdt_seq": number,
"created_at": string,
"created_by": string,
"event_id": string | null,
"guide_department_id": string | null,
"id": string,
"is_council_guide": boolean,
"kind": string,
"meeting_at": string,
"status": Database["public"]['Enums']["meeting_status"],
"tags": (string)[],
"template_id": string | null,
"term_id": string,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "meeting_minutes"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_position":
{ Args: { "p_name": string,"p_sort_order"?: number,"p_term_id": string }; Returns: {
              "created_at": string,
"id": string,
"is_active": boolean,
"name": string,
"sort_order": number,
"term_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "positions"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_schedule":
{ Args: { "p_audience"?: string,"p_color"?: string,"p_department_id"?: string,"p_department_ids"?: (string)[],"p_description"?: string,"p_end_date": string,"p_ends_at": string,"p_event_id": string,"p_is_all_day": boolean,"p_location"?: string,"p_start_date": string,"p_starts_at": string,"p_term_id": string,"p_title": string }; Returns: {
              "audience": string,
"color": string,
"created_at": string,
"created_by": string,
"department_id": string | null,
"department_ids": (string)[],
"description": string,
"end_date": string | null,
"ends_at": string | null,
"event_id": string | null,
"id": string,
"is_all_day": boolean,
"location": string,
"start_date": string | null,
"starts_at": string | null,
"term_id": string,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "schedules"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_task":
{ Args: { "p_assignee_id"?: string,"p_department_id": string,"p_description"?: string,"p_due_date"?: string,"p_priority"?: Database["public"]['Enums']["task_priority"],"p_start_date"?: string,"p_term_id": string,"p_title": string,"p_visibility_mode"?: Database["public"]['Enums']["visibility_mode"] }; Returns: {
              "archived_at": string | null,
"archived_by": string | null,
"assignee_id": string | null,
"completed_at": string | null,
"created_at": string,
"creator_id": string,
"department_id": string | null,
"description": string,
"due_date": string | null,
"id": string,
"manager_id": string,
"page_id": string | null,
"priority": Database["public"]['Enums']["task_priority"],
"start_date": string | null,
"status": Database["public"]['Enums']["task_status"],
"term_id": string,
"title": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["visibility_mode"]
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_task_page":
{ Args: { "p_state": string,"p_state_vector": string,"p_task_id": string }; Returns: string
                           },
"create_task_with_assignees":
{ Args: { "p_assignee_ids"?: (string)[],"p_department_id": string,"p_description"?: string,"p_due_date"?: string,"p_priority"?: Database["public"]['Enums']["task_priority"],"p_start_date"?: string,"p_term_id": string,"p_title": string,"p_visibility_mode"?: Database["public"]['Enums']["visibility_mode"] }; Returns: {
              "archived_at": string | null,
"archived_by": string | null,
"assignee_id": string | null,
"completed_at": string | null,
"created_at": string,
"creator_id": string,
"department_id": string | null,
"description": string,
"due_date": string | null,
"id": string,
"manager_id": string,
"page_id": string | null,
"priority": Database["public"]['Enums']["task_priority"],
"start_date": string | null,
"status": Database["public"]['Enums']["task_status"],
"term_id": string,
"title": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["visibility_mode"]
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"deletable_finance_versions":
{ Args: { "p_doc_id": string }; Returns: string[]
                           },
"delete_account":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"delete_approved_account":
{ Args: { "p_account_id": string }; Returns: undefined
                           },
"delete_card_news":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_card_template":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_dashboard_link":
{ Args: { "p_link_id": string }; Returns: undefined
                           },
"delete_department":
{ Args: { "p_department_id": string }; Returns: undefined
                           },
"delete_event_resource":
{ Args: { "p_resource_id": string }; Returns: string
                           },
"delete_meeting":
{ Args: { "p_meeting_id": string }; Returns: undefined
                           },
"delete_meeting_template":
{ Args: { "p_template_id": string }; Returns: undefined
                           },
"delete_notifications":
{ Args: { "p_id"?: string }; Returns: undefined
                           },
"delete_page":
{ Args: { "p_page_id": string }; Returns: undefined
                           },
"delete_photo_post":
{ Args: { "p_post_id": string }; Returns: undefined
                           },
"delete_position":
{ Args: { "p_position_id": string }; Returns: undefined
                           },
"delete_recruitment_department":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_recruitment_interview_question":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_recruitment_question":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_schedule":
{ Args: { "p_schedule_id": string }; Returns: undefined
                           },
"delete_suggestion":
{ Args: { "p_suggestion_id": string }; Returns: undefined
                           },
"delete_suggestion_message":
{ Args: { "p_message_id": string }; Returns: undefined
                           },
"delete_task":
{ Args: { "p_task_id": string }; Returns: undefined
                           },
"end_membership":
{ Args: { "p_membership_id": string,"p_transfer_to"?: string }; Returns: {
              "approved_account_id": string | null,
"department_id": string | null,
"id": string,
"is_active": boolean,
"joined_at": string,
"left_at": string | null,
"position_id": string | null,
"role": Database["public"]['Enums']["member_role"],
"term_id": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "memberships"
        isOneToOne: true
        isSetofReturn: false
      } },
"hook_before_user_created":
{ Args: { "event": Json }; Returns: Json
                           },
"import_finance_doc":
{ Args: { "p_base_date": string,"p_file_name": string,"p_file_path": string,"p_semester": string,"p_sensitive": boolean,"p_term_id": string,"p_title": string }; Returns: string
                           },
"import_previous_term":
{ Args: { "p_parts": (string)[] }; Returns: Json
                           },
"import_recruitment_departments":
{ Args: { "p_recruitment_id": string,"p_term_id": string }; Returns: number
                           },
"import_recruitment_interview_questions":
{ Args: { "p_recruitment_id": string,"p_source_id": string }; Returns: number
                           },
"import_recruitment_questions":
{ Args: { "p_recruitment_id": string,"p_source_id": string }; Returns: number
                           },
"list_site_accounts":
{ Args: { "p_filter"?: string,"p_page"?: number,"p_query"?: string }; Returns: Json
                           },
"list_term_members":
{ Args: { "p_term_id": string }; Returns: {
              "department": string,"email": string,"is_active": boolean,"name": string,"position": string,"role": Database["public"]['Enums']["member_role"],"student_no": string
            }[]
                           },
"mark_notifications_read":
{ Args: { "p_id"?: string }; Returns: undefined
                           },
"meeting_edit_amounts":
{ Args: { "p_meeting_id": string }; Returns: {
              "amount": number,"user_id": string
            }[]
                           },
"meeting_updates_after":
{ Args: { "p_after": number,"p_meeting_id": string }; Returns: {
              "sequence_no": number,"update_bytes": string
            }[]
                           },
"membership_responsibilities":
{ Args: { "p_membership_id": string }; Returns: {
              "assigned_open_tasks": number,"managed_open_tasks": number,"restricted_managed_tasks": number
            }[]
                           },
"move_meeting_to_page":
{ Args: { "p_meeting_id": string }; Returns: undefined
                           },
"move_recruitment_interview_stage":
{ Args: { "p_application_id": string,"p_department_id": string,"p_stage": string }; Returns: undefined
                           },
"prepare_next_term":
{ Args: { "p_name": string }; Returns: string
                           },
"previous_term_guides":
{ Args: Record<PropertyKey, never>; Returns: {
              "department_name": string,"id": string,"is_council_guide": boolean,"snapshot": string,"tags": (string)[],"title": string,"updates": (string)[]
            }[]
                           },
"previous_term_summary":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"publish_recruitment_results":
{ Args: { "p_at"?: string,"p_id": string }; Returns: undefined
                           },
"reactivate_membership":
{ Args: { "p_account_id": string }; Returns: {
              "approved_account_id": string | null,
"department_id": string | null,
"id": string,
"is_active": boolean,
"joined_at": string,
"left_at": string | null,
"position_id": string | null,
"role": Database["public"]['Enums']["member_role"],
"term_id": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "memberships"
        isOneToOne: true
        isSetofReturn: false
      } },
"record_finance_review":
{ Args: { "p_doc_id": string,"p_result": string,"p_version": number }; Returns: undefined
                           },
"recruitment_passed_list":
{ Args: { "p_id": string }; Returns: {
              "application_id": string,"department_id": string,"email": string,"name": string,"registered": boolean,"student_no": string
            }[]
                           },
"register_approved_accounts":
{ Args: { "p_rows": Json,"p_term_id": string }; Returns: {
              "account_id": string,"email": string,"error": string,"row_no": number
            }[]
                           },
"register_event_upload":
{ Args: { "p_description"?: string,"p_event_id": string,"p_storage_path": string,"p_title": string }; Returns: {
              "created_at": string,
"description": string,
"event_id": string,
"external_url": string | null,
"id": string,
"resource_type": Database["public"]['Enums']["event_resource_type"],
"size_bytes": number | null,
"storage_path": string | null,
"term_id": string,
"title": string,
"uploaded_by": string
            }
                          SetofOptions: {
        from: "*"
        to: "event_resources"
        isOneToOne: true
        isSetofReturn: false
      } },
"register_finance_form":
{ Args: { "p_description": string,"p_file_name": string,"p_file_path": string,"p_name": string,"p_sensitive": boolean,"p_term_id": string }; Returns: string
                           },
"register_recruitment_passed":
{ Args: { "p_application_ids"?: (string)[],"p_id": string }; Returns: Json
                           },
"remove_event_access_rule":
{ Args: { "p_rule_id": string }; Returns: undefined
                           },
"remove_finance_item":
{ Args: { "p_form": boolean,"p_id": string }; Returns: string[]
                           },
"remove_meeting_editor":
{ Args: { "p_meeting_id": string,"p_user_id": string }; Returns: undefined
                           },
"remove_next_executive":
{ Args: { "p_account_id": string }; Returns: undefined
                           },
"remove_recruitment_viewer":
{ Args: { "p_recruitment_id": string,"p_user_id": string }; Returns: undefined
                           },
"remove_task_access_rule":
{ Args: { "p_rule_id": string }; Returns: undefined
                           },
"reopen_recruitment":
{ Args: { "p_ends_at": string,"p_id": string }; Returns: undefined
                           },
"reorder_dashboard_links":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"reorder_departments":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"reorder_positions":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"reorder_recruitment_departments":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"reorder_recruitment_interview_questions":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"reorder_recruitment_questions":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"restore_task":
{ Args: { "p_task_id": string }; Returns: {
              "archived_at": string | null,
"archived_by": string | null,
"assignee_id": string | null,
"completed_at": string | null,
"created_at": string,
"creator_id": string,
"department_id": string | null,
"description": string,
"due_date": string | null,
"id": string,
"manager_id": string,
"page_id": string | null,
"priority": Database["public"]['Enums']["task_priority"],
"start_date": string | null,
"status": Database["public"]['Enums']["task_status"],
"term_id": string,
"title": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["visibility_mode"]
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"save_card_news":
{ Args: { "p_id": string,"p_slides": Json,"p_template_id": string,"p_title": string }; Returns: string
                           },
"save_card_template":
{ Args: { "p_background_color": string,"p_background_path": string,"p_font_path": string,"p_height": number,"p_id": string,"p_layouts": Json,"p_name": string,"p_term_id": string,"p_width": number }; Returns: string
                           },
"save_finance_form":
{ Args: { "p_file_name": string,"p_file_path": string,"p_id": string,"p_name": string,"p_sensitive": boolean,"p_term_id": string }; Returns: string
                           },
"save_finance_web_version":
{ Args: { "p_doc_id": string,"p_expected_version": number,"p_file_name": string,"p_file_path": string }; Returns: number
                           },
"save_meeting_snapshot":
{ Args: { "p_last_sequence_no": number,"p_meeting_id": string,"p_state": string,"p_state_vector": string }; Returns: undefined
                           },
"save_meeting_update":
{ Args: { "p_client_update_id": string,"p_meeting_id": string,"p_update": string }; Returns: number
                           },
"save_my_private_info":
{ Args: { "p_consent_version": string,"p_full_name": string,"p_phone": string,"p_student_no": string }; Returns: {
              "consent_version": string,
"consented_at": string,
"phone": string | null,
"student_no": string,
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "profile_private"
        isOneToOne: true
        isSetofReturn: false
      } },
"save_photo_post":
{ Args: { "p_body": Json,"p_cover_url"?: string,"p_description": string,"p_expected_revision"?: number,"p_post_id": string,"p_tags"?: (string)[],"p_title": string }; Returns: string
                           },
"save_recruitment":
{ Args: { "p_description": string,"p_ends_at": string,"p_id": string,"p_starts_at": string,"p_term_id": string,"p_title": string }; Returns: string
                           },
"save_recruitment_department":
{ Args: { "p_description": string,"p_id": string,"p_name": string,"p_recruitment_id": string,"p_sort_order": number }; Returns: string
                           },
"save_recruitment_interview":
{ Args: { "p_application_id": string,"p_location": string,"p_scheduled_at": string }; Returns: undefined
                           },
"save_recruitment_interview_note":
{ Args: { "p_application_id": string,"p_body": string,"p_question_id": string }; Returns: undefined
                           },
"save_recruitment_interview_question":
{ Args: { "p_application_id": string,"p_department_id": string,"p_id": string,"p_label": string,"p_recruitment_id": string }; Returns: string
                           },
"save_recruitment_question":
{ Args: { "p_description": string,"p_id": string,"p_kind": Database["public"]['Enums']["recruitment_question_kind"],"p_label": string,"p_max_length": number,"p_options": (string)[],"p_recruitment_id": string,"p_required": boolean }; Returns: string
                           },
"set_approved_student_no":
{ Args: { "p_account_id": string,"p_student_no": string }; Returns: {
              "activated_at": string | null,
"activated_user_id": string | null,
"created_at": string,
"department_id": string | null,
"email": string,
"id": string,
"is_active": boolean,
"position_id": string | null,
"registered_by": string | null,
"role": Database["public"]['Enums']["member_role"],
"student_no": string | null,
"term_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "approved_council_accounts"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_council_generation":
{ Args: { "p_generation": number }; Returns: {
              "brand_color": string,
"council_generation": number | null,
"council_name": string,
"id": boolean,
"logo_path": string | null,
"task_due_soon_days": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "site_settings"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_council_name":
{ Args: { "p_name": string }; Returns: {
              "brand_color": string,
"council_generation": number | null,
"council_name": string,
"id": boolean,
"logo_path": string | null,
"task_due_soon_days": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "site_settings"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_dashboard_link_active":
{ Args: { "p_active": boolean,"p_link_id": string }; Returns: undefined
                           },
"set_department_active":
{ Args: { "p_active": boolean,"p_department_id": string }; Returns: {
              "color": string,
"created_at": string,
"id": string,
"is_active": boolean,
"is_finance": boolean,
"lineage_id": string,
"name": string,
"sort_order": number,
"term_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "departments"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_event_visibility":
{ Args: { "p_event_id": string,"p_mode": Database["public"]['Enums']["event_visibility"] }; Returns: {
              "created_at": string,
"created_by": string,
"description": string,
"ends_at": string | null,
"id": string,
"manager_id": string,
"name": string,
"owner_department_id": string,
"starts_at": string | null,
"status": Database["public"]['Enums']["event_status"],
"term_id": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["event_visibility"]
            }
                          SetofOptions: {
        from: "*"
        to: "events"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_finance_department":
{ Args: { "p_department_id": string }; Returns: undefined
                           },
"set_finance_reviewer":
{ Args: { "p_doc_id": string,"p_reviewer_id": string }; Returns: undefined
                           },
"set_meeting_author":
{ Args: { "p_author_id": string,"p_meeting_id": string }; Returns: {
              "author_id": string,
"category": string,
"confirmed_at": string | null,
"confirmed_by": string | null,
"crdt_seq": number,
"created_at": string,
"created_by": string,
"event_id": string | null,
"guide_department_id": string | null,
"id": string,
"is_council_guide": boolean,
"kind": string,
"meeting_at": string,
"status": Database["public"]['Enums']["meeting_status"],
"tags": (string)[],
"template_id": string | null,
"term_id": string,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "meeting_minutes"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_meeting_category":
{ Args: { "p_category": string,"p_meeting_id": string }; Returns: undefined
                           },
"set_meeting_scope":
{ Args: { "p_department_ids"?: (string)[],"p_meeting_id": string,"p_scope": string }; Returns: undefined
                           },
"set_meeting_template_active":
{ Args: { "p_active": boolean,"p_template_id": string }; Returns: {
              "blocks": NonNullable<Json>,
"created_at": string,
"created_by": string,
"id": string,
"is_active": boolean,
"name": string,
"term_id": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "meeting_templates"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_member_private_info":
{ Args: { "p_phone": string,"p_student_no": string,"p_user_id": string }; Returns: undefined
                           },
"set_position_active":
{ Args: { "p_active": boolean,"p_position_id": string }; Returns: {
              "created_at": string,
"id": string,
"is_active": boolean,
"name": string,
"sort_order": number,
"term_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "positions"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_recruitment_ended":
{ Args: { "p_ended": boolean,"p_id": string }; Returns: undefined
                           },
"set_recruitment_interview_done":
{ Args: { "p_application_id": string,"p_done": boolean }; Returns: undefined
                           },
"set_recruitment_result":
{ Args: { "p_application_id": string,"p_department_id": string,"p_result": Database["public"]['Enums']["recruitment_result"] }; Returns: undefined
                           },
"set_recruitment_status":
{ Args: { "p_action": string,"p_id": string }; Returns: undefined
                           },
"set_site_brand_color":
{ Args: { "p_color": string }; Returns: {
              "brand_color": string,
"council_generation": number | null,
"council_name": string,
"id": boolean,
"logo_path": string | null,
"task_due_soon_days": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "site_settings"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_site_logo":
{ Args: { "p_path": string }; Returns: {
              "brand_color": string,
"council_generation": number | null,
"council_name": string,
"id": boolean,
"logo_path": string | null,
"task_due_soon_days": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "site_settings"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_task_assignees":
{ Args: { "p_task_id": string,"p_user_ids": (string)[] }; Returns: {
              "archived_at": string | null,
"archived_by": string | null,
"assignee_id": string | null,
"completed_at": string | null,
"created_at": string,
"creator_id": string,
"department_id": string | null,
"description": string,
"due_date": string | null,
"id": string,
"manager_id": string,
"page_id": string | null,
"priority": Database["public"]['Enums']["task_priority"],
"start_date": string | null,
"status": Database["public"]['Enums']["task_status"],
"term_id": string,
"title": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["visibility_mode"]
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_task_due_soon_days":
{ Args: { "p_days": number }; Returns: {
              "brand_color": string,
"council_generation": number | null,
"council_name": string,
"id": boolean,
"logo_path": string | null,
"task_due_soon_days": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "site_settings"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_task_manager":
{ Args: { "p_manager_id": string,"p_task_id": string }; Returns: {
              "archived_at": string | null,
"archived_by": string | null,
"assignee_id": string | null,
"completed_at": string | null,
"created_at": string,
"creator_id": string,
"department_id": string | null,
"description": string,
"due_date": string | null,
"id": string,
"manager_id": string,
"page_id": string | null,
"priority": Database["public"]['Enums']["task_priority"],
"start_date": string | null,
"status": Database["public"]['Enums']["task_status"],
"term_id": string,
"title": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["visibility_mode"]
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_task_visibility":
{ Args: { "p_mode": Database["public"]['Enums']["visibility_mode"],"p_task_id": string }; Returns: {
              "archived_at": string | null,
"archived_by": string | null,
"assignee_id": string | null,
"completed_at": string | null,
"created_at": string,
"creator_id": string,
"department_id": string | null,
"description": string,
"due_date": string | null,
"id": string,
"manager_id": string,
"page_id": string | null,
"priority": Database["public"]['Enums']["task_priority"],
"start_date": string | null,
"status": Database["public"]['Enums']["task_status"],
"term_id": string,
"title": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["visibility_mode"]
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_term_transition_approval":
{ Args: { "p_approve": boolean }; Returns: undefined
                           },
"submit_recruitment_application":
{ Args: { "p_answers": Json,"p_choices": (string)[],"p_recruitment_id": string }; Returns: string
                           },
"submit_suggestion":
{ Args: { "p_content": string,"p_request_id": string,"p_title": string,"p_visibility"?: string }; Returns: string
                           },
"suggestion_author_identity":
{ Args: { "p_suggestion_id": string }; Returns: {
              "display_name": string,"email": string
            }[]
                           },
"term_transition_preview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"transition_term":
{ Args: { "p_confirm_name": string }; Returns: string
                           },
"update_approved_account":
{ Args: { "p_account_id": string,"p_department_id"?: string,"p_position_id"?: string,"p_role": Database["public"]['Enums']["member_role"] }; Returns: {
              "activated_at": string | null,
"activated_user_id": string | null,
"created_at": string,
"department_id": string | null,
"email": string,
"id": string,
"is_active": boolean,
"position_id": string | null,
"registered_by": string | null,
"role": Database["public"]['Enums']["member_role"],
"student_no": string | null,
"term_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "approved_council_accounts"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_dashboard_link":
{ Args: { "p_description"?: string,"p_link_id": string,"p_name": string,"p_sort_order"?: number,"p_url": string }; Returns: {
              "created_at": string,
"description": string,
"icon_key": string | null,
"id": string,
"is_active": boolean,
"name": string,
"sort_order": number,
"url": string
            }
                          SetofOptions: {
        from: "*"
        to: "dashboard_links"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_department":
{ Args: { "p_color"?: string,"p_department_id": string,"p_name": string,"p_sort_order": number }; Returns: {
              "color": string,
"created_at": string,
"id": string,
"is_active": boolean,
"is_finance": boolean,
"lineage_id": string,
"name": string,
"sort_order": number,
"term_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "departments"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_event":
{ Args: { "p_description": string,"p_ends_at": string,"p_event_id": string,"p_manager_id": string,"p_name": string,"p_starts_at": string }; Returns: {
              "created_at": string,
"created_by": string,
"description": string,
"ends_at": string | null,
"id": string,
"manager_id": string,
"name": string,
"owner_department_id": string,
"starts_at": string | null,
"status": Database["public"]['Enums']["event_status"],
"term_id": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["event_visibility"]
            }
                          SetofOptions: {
        from: "*"
        to: "events"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_meeting":
{ Args: { "p_meeting_at": string,"p_meeting_id": string,"p_title": string }; Returns: {
              "author_id": string,
"category": string,
"confirmed_at": string | null,
"confirmed_by": string | null,
"crdt_seq": number,
"created_at": string,
"created_by": string,
"event_id": string | null,
"guide_department_id": string | null,
"id": string,
"is_council_guide": boolean,
"kind": string,
"meeting_at": string,
"status": Database["public"]['Enums']["meeting_status"],
"tags": (string)[],
"template_id": string | null,
"term_id": string,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "meeting_minutes"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_meeting_template":
{ Args: { "p_blocks": Json,"p_name": string,"p_template_id": string }; Returns: {
              "blocks": NonNullable<Json>,
"created_at": string,
"created_by": string,
"id": string,
"is_active": boolean,
"name": string,
"term_id": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "meeting_templates"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_member":
{ Args: { "p_department_id": string,"p_display_name": string,"p_membership_id": string,"p_memo": string,"p_phone": string,"p_position_id": string,"p_role": Database["public"]['Enums']["member_role"],"p_student_no": string }; Returns: undefined
                           },
"update_page":
{ Args: { "p_department_ids"?: (string)[],"p_page_id": string,"p_scope": string,"p_tags": (string)[],"p_title": string,"p_user_ids"?: (string)[] }; Returns: {
              "author_id": string,
"category": string,
"confirmed_at": string | null,
"confirmed_by": string | null,
"crdt_seq": number,
"created_at": string,
"created_by": string,
"event_id": string | null,
"guide_department_id": string | null,
"id": string,
"is_council_guide": boolean,
"kind": string,
"meeting_at": string,
"status": Database["public"]['Enums']["meeting_status"],
"tags": (string)[],
"template_id": string | null,
"term_id": string,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "meeting_minutes"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_position":
{ Args: { "p_name": string,"p_position_id": string,"p_sort_order": number }; Returns: {
              "created_at": string,
"id": string,
"is_active": boolean,
"name": string,
"sort_order": number,
"term_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "positions"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_schedule":
{ Args: { "p_audience"?: string,"p_color"?: string,"p_department_id"?: string,"p_department_ids"?: (string)[],"p_description"?: string,"p_end_date": string,"p_ends_at": string,"p_is_all_day": boolean,"p_location"?: string,"p_schedule_id": string,"p_start_date": string,"p_starts_at": string,"p_title": string }; Returns: {
              "audience": string,
"color": string,
"created_at": string,
"created_by": string,
"department_id": string | null,
"department_ids": (string)[],
"description": string,
"end_date": string | null,
"ends_at": string | null,
"event_id": string | null,
"id": string,
"is_all_day": boolean,
"location": string,
"start_date": string | null,
"starts_at": string | null,
"term_id": string,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "schedules"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_suggestion_message":
{ Args: { "p_body": string,"p_message_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"body": string,
"created_at": string,
"id": string,
"message_type": Database["public"]['Enums']["suggestion_message_type"],
"suggestion_id": string,
"updated_at": string | null,
"writer_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "suggestion_messages"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_task":
{ Args: { "p_assignee_id": string,"p_due_date": string,"p_priority": Database["public"]['Enums']["task_priority"],"p_start_date": string,"p_task_id": string,"p_title": string }; Returns: {
              "archived_at": string | null,
"archived_by": string | null,
"assignee_id": string | null,
"completed_at": string | null,
"created_at": string,
"creator_id": string,
"department_id": string | null,
"description": string,
"due_date": string | null,
"id": string,
"manager_id": string,
"page_id": string | null,
"priority": Database["public"]['Enums']["task_priority"],
"start_date": string | null,
"status": Database["public"]['Enums']["task_status"],
"term_id": string,
"title": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["visibility_mode"]
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_task_description":
{ Args: { "p_description": string,"p_task_id": string }; Returns: {
              "archived_at": string | null,
"archived_by": string | null,
"assignee_id": string | null,
"completed_at": string | null,
"created_at": string,
"creator_id": string,
"department_id": string | null,
"description": string,
"due_date": string | null,
"id": string,
"manager_id": string,
"page_id": string | null,
"priority": Database["public"]['Enums']["task_priority"],
"start_date": string | null,
"status": Database["public"]['Enums']["task_status"],
"term_id": string,
"title": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["visibility_mode"]
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_task_with_assignees":
{ Args: { "p_assignee_ids": (string)[],"p_due_date": string,"p_priority": Database["public"]['Enums']["task_priority"],"p_start_date": string,"p_task_id": string,"p_title": string }; Returns: {
              "archived_at": string | null,
"archived_by": string | null,
"assignee_id": string | null,
"completed_at": string | null,
"created_at": string,
"creator_id": string,
"department_id": string | null,
"description": string,
"due_date": string | null,
"id": string,
"manager_id": string,
"page_id": string | null,
"priority": Database["public"]['Enums']["task_priority"],
"start_date": string | null,
"status": Database["public"]['Enums']["task_status"],
"term_id": string,
"title": string,
"updated_at": string,
"visibility_mode": Database["public"]['Enums']["visibility_mode"]
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"withdraw_suggestion":
{ Args: { "p_suggestion_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "acl_role_group": "ALL_COUNCIL"|"DIRECTORS"|"EXECUTIVES","acl_subject_type": "DEPARTMENT"|"USER"|"ROLE_GROUP","event_resource_type": "UPLOAD"|"EXTERNAL_LINK","event_status": "PLANNING"|"ACTIVE"|"COMPLETED"|"ARCHIVED","event_visibility": "ALL_COUNCIL"|"RESTRICTED","meeting_status": "DRAFT"|"CONFIRMED"|"ARCHIVED","member_role": "MEMBER"|"DIRECTOR"|"EXECUTIVE","recruitment_question_kind": "SHORT"|"LONG"|"LINK"|"SINGLE"|"MULTI","recruitment_result": "PASSED"|"FAILED","recruitment_status": "DRAFT"|"PUBLISHED"|"CANCELED","suggestion_message_type": "AUTHOR_VISIBLE"|"INTERNAL","suggestion_status": "RECEIVED"|"IN_REVIEW"|"RESOLVED"|"CLOSED","task_priority": "LOW"|"NORMAL"|"HIGH","task_status": "TODO"|"IN_PROGRESS"|"REVIEW"|"DONE","term_status": "DRAFT"|"ACTIVE"|"CLOSED","visibility_mode": "DEFAULT"|"RESTRICTED"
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
            "acl_role_group": ["ALL_COUNCIL", "DIRECTORS", "EXECUTIVES"],"acl_subject_type": ["DEPARTMENT", "USER", "ROLE_GROUP"],"event_resource_type": ["UPLOAD", "EXTERNAL_LINK"],"event_status": ["PLANNING", "ACTIVE", "COMPLETED", "ARCHIVED"],"event_visibility": ["ALL_COUNCIL", "RESTRICTED"],"meeting_status": ["DRAFT", "CONFIRMED", "ARCHIVED"],"member_role": ["MEMBER", "DIRECTOR", "EXECUTIVE"],"recruitment_question_kind": ["SHORT", "LONG", "LINK", "SINGLE", "MULTI"],"recruitment_result": ["PASSED", "FAILED"],"recruitment_status": ["DRAFT", "PUBLISHED", "CANCELED"],"suggestion_message_type": ["AUTHOR_VISIBLE", "INTERNAL"],"suggestion_status": ["RECEIVED", "IN_REVIEW", "RESOLVED", "CLOSED"],"task_priority": ["LOW", "NORMAL", "HIGH"],"task_status": ["TODO", "IN_PROGRESS", "REVIEW", "DONE"],"term_status": ["DRAFT", "ACTIVE", "CLOSED"],"visibility_mode": ["DEFAULT", "RESTRICTED"]
          }
        }
} as const

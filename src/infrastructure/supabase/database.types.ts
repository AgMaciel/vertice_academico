export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      courses: Table<
        { id: string; title: string; category: string; description: string; is_published: boolean; created_at: string; updated_at: string },
        { id: string; title: string; category: string; description: string; is_published?: boolean }
      >;
      profiles: Table<
        { id: string; display_name: string; email: string | null; role: 'admin' | 'student'; created_at: string; updated_at: string },
        { id: string; display_name?: string; email?: string | null; role?: 'admin' | 'student' }
      >;
      disciplines: Table<
        { id: string; course_id: string | null; name: string; target_accuracy: number; is_published: boolean; created_at: string; updated_at: string },
        { id: string; course_id?: string | null; name: string; target_accuracy?: number; is_published?: boolean }
      >;
      questions: Table<
        {
          id: string;
          discipline_id: string;
          question_type: 'mc' | 'tf';
          difficulty: 'facil' | 'medio' | 'dificil';
          source_ref: string;
          prompt: string;
          options: Json;
          correct_option: string;
          explanation: string;
          tags: string[];
          is_published: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          discipline_id: string;
          question_type: 'mc' | 'tf';
          difficulty: 'facil' | 'medio' | 'dificil';
          source_ref: string;
          prompt: string;
          options: Json;
          correct_option: string;
          explanation?: string;
          tags?: string[];
          is_published?: boolean;
        }
      >;
      study_sessions: Table<
        { id: string; user_id: string; started_at: string; finished_at: string | null; created_at: string },
        { id?: string; user_id: string; started_at?: string; finished_at?: string | null }
      >;
      user_answers: Table<
        {
          id: string;
          user_id: string;
          question_id: string;
          discipline_id: string;
          difficulty: 'facil' | 'medio' | 'dificil';
          study_session_id: string | null;
          selected_option: string;
          is_correct: boolean;
          time_sec: number;
          answered_at: string;
        },
        never
      >;
      admin_audit_log: Table<
        {
          id: number;
          actor_id: string | null;
          action: 'insert' | 'update' | 'delete';
          entity: string;
          entity_id: string;
          before_data: Json | null;
          after_data: Json | null;
          occurred_at: string;
        },
        never
      >;
    };
    Views: {
      vw_published_courses: {
        Row: {
          id: string;
          title: string;
          category: string;
          description: string;
          question_count: number;
        };
        Relationships: [];
      };
      vw_published_questions: {
        Row: {
          id: string;
          discipline_id: string;
          question_type: 'mc' | 'tf';
          difficulty: 'facil' | 'medio' | 'dificil';
          source_ref: string;
          prompt: string;
          options: Json;
          tags: string[];
          created_at: string;
          updated_at: string;
        };
        Relationships: [];
      };
      vw_user_timeseries: {
        Row: {
          user_id: string;
          answer_date: string;
          total_attempts: number;
          correct_attempts: number;
          accuracy_pct: number;
          avg_time_sec: number;
        };
        Relationships: [];
      };
      vw_user_discipline_stats: {
        Row: {
          user_id: string;
          discipline_id: string;
          discipline_name: string;
          target_accuracy: number;
          total_attempts: number;
          correct_attempts: number;
          review_count: number;
          accuracy_pct: number;
          avg_time_sec: number;
          stddev_time_sec: number;
          easy_attempts: number;
          medium_attempts: number;
          hard_attempts: number;
        };
        Relationships: [];
      };
      vw_grafana_discipline_stats: {
        Row: {
          discipline_id: string;
          discipline_name: string;
          target_accuracy: number;
          total_questions: number;
          total_attempts: number;
          correct_attempts: number;
          accuracy_pct: number;
          avg_time_sec: number;
          stddev_time_sec: number;
        };
        Relationships: [];
      };
      vw_grafana_timeseries: {
        Row: {
          user_id: string;
          discipline_id: string;
          answer_date: string;
          total_attempts: number;
          correct_attempts: number;
          accuracy_pct: number;
          avg_time_sec: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      submit_answer: {
        Args: {
          p_question_id: string;
          p_selected_option: string;
          p_time_sec: number;
          p_study_session_id?: string | null;
        };
        Returns: Array<{
          answer_id: string;
          user_id: string;
          question_id: string;
          discipline_id: string;
          difficulty: 'facil' | 'medio' | 'dificil';
          selected_option: string;
          is_correct: boolean;
          time_sec: number;
          answered_at: string;
          correct_option: string;
          explanation: string;
        }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

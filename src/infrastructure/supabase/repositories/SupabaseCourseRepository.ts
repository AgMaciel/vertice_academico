import type { CourseRepository } from '../../../application/ports/CourseRepository.js';
import type { Course, CreateCourseInput, PublishedCourse, UpdateCourseInput } from '../../../domain/entities/Course.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../database.types.js';
import { throwIfSupabaseError } from '../errors.js';

function mapCourse(row: Database['public']['Tables']['courses']['Row']): Course {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description,
    isPublished: row.is_published,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export class SupabaseCourseRepository implements CourseRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async findById(id: string): Promise<Course | null> {
    const { data, error } = await this.client.from('courses').select('*').eq('id', id).maybeSingle();
    throwIfSupabaseError(error, 'buscar curso');
    return data ? mapCourse(data) : null;
  }

  async findMany(): Promise<Course[]> {
    const { data, error } = await this.client.from('courses').select('*').order('title');
    throwIfSupabaseError(error, 'listar cursos');
    return (data ?? []).map(mapCourse);
  }

  async findPublished(): Promise<PublishedCourse[]> {
    const { data, error } = await this.client.from('vw_published_courses').select('*').order('title');
    throwIfSupabaseError(error, 'listar cursos publicados');
    return (data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      category: row.category,
      description: row.description,
      questionCount: row.question_count
    }));
  }

  async create(input: CreateCourseInput): Promise<Course> {
    const { data, error } = await this.client.from('courses').insert({
      id: input.id,
      title: input.title,
      category: input.category,
      description: input.description,
      is_published: input.isPublished
    }).select('*').single();
    throwIfSupabaseError(error, 'criar curso');
    if (!data) throw new Error('O Supabase não retornou o curso criado.');
    return mapCourse(data);
  }

  async update(id: string, input: UpdateCourseInput): Promise<Course> {
    const patch: Database['public']['Tables']['courses']['Update'] = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.category !== undefined) patch.category = input.category;
    if (input.description !== undefined) patch.description = input.description;
    if (input.isPublished !== undefined) patch.is_published = input.isPublished;

    const { data, error } = await this.client.from('courses').update(patch).eq('id', id).select('*').single();
    throwIfSupabaseError(error, 'atualizar curso');
    if (!data) throw new Error('O Supabase não retornou o curso atualizado.');
    return mapCourse(data);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.client.from('courses').delete().eq('id', id);
    throwIfSupabaseError(error, 'excluir curso');
  }
}

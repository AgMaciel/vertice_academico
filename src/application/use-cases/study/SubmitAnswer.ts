import type { AuthGateway } from '../../ports/AuthGateway.js';
import type { AnswerRepository } from '../../ports/AnswerRepository.js';
import type { StudyQuestionRepository } from '../../ports/QuestionRepository.js';
import type { SubmitAnswerInput } from '../../../domain/entities/UserAnswer.js';

export class SubmitAnswer {
  constructor(
    private readonly questions: StudyQuestionRepository,
    private readonly answers: AnswerRepository,
    private readonly auth: AuthGateway
  ) {}

  async execute(input: SubmitAnswerInput) {
    await this.auth.requireRole('student');
    if (!input.questionId.trim() || !input.selectedOption.trim()) {
      throw new Error('Questão e alternativa selecionada são obrigatórias.');
    }
    if (!Number.isInteger(input.timeSec) || input.timeSec < 0) {
      throw new Error('O tempo de resposta deve ser um inteiro não negativo.');
    }

    const matchingQuestion = await this.questions.findByIdForStudy(input.questionId);
    if (!matchingQuestion) throw new Error('A questão não existe ou não está publicada.');
    if (!(input.selectedOption in matchingQuestion.options)) {
      throw new Error('A alternativa selecionada não pertence à questão.');
    }

    return this.answers.submit(input);
  }
}

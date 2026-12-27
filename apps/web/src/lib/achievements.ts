import { say, text, type Unsaid } from "@/lib/say";

// By the slug of the achievement in the database.

const ACHIEVEMENTS: Record<string, { name: Unsaid; description: Unsaid }> = {
  first_quiz: { name: text("Primeiro Quiz"), description: text("Complete seu primeiro quiz.") },
  quizzes_10: { name: text("Curioso"), description: text("Complete 10 quizzes.") },
  quizzes_50: { name: text("Viciado em Quiz"), description: text("Complete 50 quizzes.") },
  quizzes_100: { name: text("Lendário"), description: text("Complete 100 quizzes.") },
  xp_100: { name: text("Iniciante"), description: text("Acumule 100 XP.") },
  xp_500: { name: text("Experiente"), description: text("Acumule 500 XP.") },
  xp_1000: { name: text("Mestre"), description: text("Acumule 1.000 XP.") },
  xp_5000: { name: text("Grão-Mestre"), description: text("Acumule 5.000 XP.") },
  streak_3: { name: text("Em Ritmo"), description: text("Mantenha uma streak de 3 dias.") },
  streak_7: { name: text("Imparável"), description: text("Mantenha uma streak de 7 dias.") },
  streak_30: { name: text("Lenda Viva"), description: text("Mantenha uma streak de 30 dias.") },
  creator_first: { name: text("Criador"), description: text("Crie seu primeiro quiz.") },
  creator_10: { name: text("Produtor"), description: text("Crie 10 quizzes.") },
  liked_5: { name: text("Queridinho"), description: text("Receba 5 curtidas nos seus quizzes.") },
  liked_50: { name: text("Influencer"), description: text("Receba 50 curtidas nos seus quizzes.") },
};

export function getAchievementText(slug: string) {
  const { name, description } = ACHIEVEMENTS[slug] ?? { name: slug.replace(/_/g, " "), description: text("Conquista do FunSona.") };
  return { name: say(name), description: say(description) };
}

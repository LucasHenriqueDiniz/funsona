// Where a quiz may show. An admin approves it (`ads_eligible`), and its author says whether it is about somebody else's work
// or brand (`others_work`, null while nobody answered).

/** The account that authored the editorial catalogue. */
export const SEED_AUTHOR_ID = "00000000-0000-0000-0000-000000000000";

/** Whether an approved quiz about somebody else's work is in the lists and open to Google. The owner decided on 2026-12-27 to
 *  look for readers first and to ask AdSense for ads only once the site has them. These pages are what a reviewer turns down, so
 *  this goes to false before that request, and back once AdSense accepts the site. It is the whole change. */
export const LISTS_OTHERS_WORK: boolean = true;

interface Quiz {
  ads_eligible?: boolean | null;
  others_work?: boolean | null;
  author_id?: string;
  settings?: { private_result?: boolean } | null;
}

/** A quiz about something intimate, such as sexuality. Its result is not stored with a person, in a count or in the browser
 *  after the tab closes. Nobody else sees that a person played it, it is not the challenge of a day, and its pages have no
 *  ads: an ad network must not learn from us who plays it. */
export const keepsNoResult = (quiz: Pick<Quiz, "settings">) => Boolean(quiz.settings?.private_result);

/** keepsNoResult() over the table of quizzes. */
export const KEEPS_NO_RESULT_SQL = "json_extract(settings, '$.private_result') IS 1";

/** With no answer, a quiz of a user counts as one: it is the side on which a mistake costs nothing. The catalogue was never
 *  asked, and stays as it is. */
const isOthersWork = ({ others_work, author_id }: Quiz) => others_work ?? author_id !== SEED_AUTHOR_ID;

/** Made by the FunSona team, with nothing of anybody else in it: beside somebody's characters the word would say that they made the
 *  quiz. The first catalogue was never asked, so its quizzes do not say it. */
export const isOfficial = ({ author_id, others_work }: Quiz) => author_id === SEED_AUTHOR_ID && others_work === false;

/** Ads beside somebody else's characters or brand are what their owners do not allow, so approval does not open them. */
export const showsAds = (quiz: Quiz) => Boolean(quiz.ads_eligible) && !isOthersWork(quiz) && !keepsNoResult(quiz);

/** In the lists, in the sitemap and open to Google. */
export const isListed = (quiz: Quiz) => Boolean(quiz.ads_eligible) && (LISTS_OTHERS_WORK || !isOthersWork(quiz));

/** isListed() over the table of quizzes, without what depends on the quiz being published. */
export const LISTED_SQL = `ads_eligible = 1${LISTS_OTHERS_WORK ? "" : ` AND NOT COALESCE(others_work, author_id <> '${SEED_AUTHOR_ID}')`}`;

// Where a quiz may show. An admin approves it (`ads_eligible`), and its author says whether it is about somebody else's work
// or brand (`others_work`, null while nobody answered).

/** The account that authored the editorial catalogue. */
export const SEED_AUTHOR_ID = "00000000-0000-0000-0000-000000000000";

/** Whether AdSense accepted the site. Until then a quiz about somebody else's work stays out of Google and of the lists, even
 *  approved: they are what a reviewer reads. The day it does, this line is the whole change. */
export const ADSENSE_ACCEPTED: boolean = false;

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

/** Ads beside somebody else's characters or brand are what their owners do not allow, so approval does not open them. */
export const showsAds = (quiz: Quiz) => Boolean(quiz.ads_eligible) && !isOthersWork(quiz) && !keepsNoResult(quiz);

/** In the lists, in the sitemap and open to Google. */
export const isListed = (quiz: Quiz) => Boolean(quiz.ads_eligible) && (ADSENSE_ACCEPTED || !isOthersWork(quiz));

/** isListed() over the table of quizzes, without what depends on the quiz being published. */
export const LISTED_SQL = `ads_eligible = 1${ADSENSE_ACCEPTED ? "" : ` AND NOT COALESCE(others_work, author_id <> '${SEED_AUTHOR_ID}')`}`;

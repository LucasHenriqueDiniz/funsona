// Where a quiz may show. An admin approves it (`ads_eligible`), and its author says whether it is about somebody else's work
// or brand (`others_work`, null when nobody asked).

/** Whether AdSense accepted the site. Until then a quiz about somebody else's work stays out of Google and of the lists, even
 *  approved: they are what a reviewer reads. The day it does, this line is the whole change. */
export const ADSENSE_ACCEPTED: boolean = false;

interface Quiz {
  ads_eligible?: boolean | null;
  others_work?: boolean | null;
}

/** Ads beside somebody else's characters or brand are what their owners do not allow, so approval does not open them. */
export const showsAds = ({ ads_eligible, others_work }: Quiz) => Boolean(ads_eligible) && !others_work;

/** In the lists, in the sitemap and open to Google. The API keeps the same rule in SQL: LISTED, in apps/api/src/db/client.ts. */
export const isListed = ({ ads_eligible, others_work }: Quiz) => Boolean(ads_eligible) && (ADSENSE_ACCEPTED || !others_work);

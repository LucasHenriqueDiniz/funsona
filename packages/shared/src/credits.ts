/** Where the pictures of a quiz come from, when their owner lets people use them as long as the page says so. Only the platform
 *  writes it, straight in the database (scripts/originals), and the pages of the quiz show it. */
export interface Credits {
  /** What stands before the list: whose work it is, that the quiz is not theirs, and what was done to the pictures. Some owners
   *  give the words to use. */
  notice: string;
  works: CreditedWork[];
}

export interface CreditedWork {
  title: string;
  author: string;
  /** The page it was taken from. */
  source: string;
  /** Absent when what allows it is a policy of the owner or the public domain, which the notice names. */
  licence?: { name: string; url: string };
}

/** A video of the owner of the work, such as a trailer. The page plays it from the owner's channel on YouTube, whose terms let any
 *  site embed it, so nothing of it is copied here. Only the platform writes it, as the credits. */
export interface OfficialVideo {
  /** The id on YouTube. */
  id: string;
  title: string;
  /** The channel it is on: the owner's, never a copy that somebody else sent. */
  channel: string;
}

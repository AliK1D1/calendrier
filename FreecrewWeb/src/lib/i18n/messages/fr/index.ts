import { auth } from "./auth";
import { common } from "./common";
import { study } from "./study";
import { schedule } from "./schedule";
import { meetups } from "./meetups";
import { plans } from "./plans";
import { groups } from "./groups";
import { places } from "./places";
import { onboarding } from "./onboarding";
import { home } from "./home";
import { profile } from "./profile";
import { about } from "./about";
import { help } from "./help";
import { admin } from "./admin";
import { sunday } from "./sunday";

/** Textes en français (Québec), la langue par défaut. Chaque domaine a son fichier. */
export const fr = {
  auth,
  common,
  study,
  schedule,
  meetups,
  plans,
  groups,
  places,
  onboarding,
  home,
  profile,
  about,
  help,
  admin,
  sunday,
};

export type Messages = typeof fr;

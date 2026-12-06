import profileData from "./profile.json";
import socialData from "./socials.json";
import experienceData from "./experience.json";
import educationData from "./education.json";
import skillsData from "./skills.json";
import { siteSchema } from "./schema";

export const { profile, socials, experience, education, skillGroups } =
  siteSchema.parse({
    profile: profileData,
    socials: socialData,
    experience: experienceData,
    education: educationData,
    skillGroups: skillsData,
  });
export type Experience = (typeof experience)[number];
export type Education = (typeof education)[number];

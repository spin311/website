import { IconDefinition } from "@fortawesome/fontawesome-svg-core";

export type Link = {
  text: string;
  href: string;
  icon: IconDefinition;
  link?: boolean;
  internal?: boolean;
};

export type Section = {
  id: string;
  icon: IconDefinition;
  text: string;
  link?: boolean;
  href?: string;
};

export type NotificationMessage = {
  id: string;
  message: string;
  type: "success" | "error" | "info";
};

export type ExperienceType = {
  title: string;
  company: string;
  desc: string[];
  years: string;
  website: string;
  logo: string;
};

export type ImageType = {
  src: string;
  srcSet?: string;
  width: number;
  height: number;
};

export type ProjectType = {
  id: number;
  extensionId?: string;
  name: string;
  ghName?: string;
  ghUrl?: string;
  type: string;
  description: string;
  img: ImageType;
  website: string | null;
  download_link?: string;
  extraLink?: { href: string; text: string; icon: IconDefinition };
  stars: number;
  forks: number;
  users?: number;
  rating?: number;
  created_at: string | null;
};

export type RepositoryType = {
  name: string;
  stargazers_count: number;
  forks_count: number;
  created_at: string;
};

export type Mail = {
  subject: string;
  sender: string;
  contact: string;
  body: string;
};

export type UninstallBody = {
  extension_name: string;
  reason: string;
  reason_code?: string;
  version?: string;
  browser?: string;
  lang?: string;
  installed?: string;
  contact?: string;
  message?: string;
};

export type UninstallEditBody = {
  token: string;
  reason: string;
  reason_code: string;
  message: string;
  contact: string;
};

export type UninstallOpenBody = {
  extension_name: string;
  version: string;
  browser: string;
  lang: string;
  installed: string;
};

export interface MailResponse {
  Message?: string;
}

import React, { useEffect, useMemo, useState } from "react";

import { useLanguage } from "../../context/LanguageContext";
import {
  ExperienceType,
  ProjectType,
  RepositoryType,
} from "../../types/ComponentTypes";

import Experience from "./experience/Experience";
import Project from "./project/Project";
import { IMAGES_URL, retinaImage } from "../../helpers/images";

import { fetchJson } from "../../helpers/api";
import { ProjectStats, withNumbers } from "../../helpers/projectNumbers";
import {
  FREE_GAME_CLAIMER,
  PROLIFIC_STUDIES_NOTIFIER,
  SEARCH_AUTOMATIC_REWARDS,
} from "../extensions/extensionInfo";

// Served by GitHub, not the site: Netlify's free plan caps the site's monthly bandwidth.
const APP_DOWNLOADS =
  "https://github.com/spin311/website/releases/download/android-apps";

type MainProps = {
  classes?: string;
};

interface ExtensionValues {
  userCount?: number;
  ratingValue?: number;
}

/** GitHub's and the Chrome Web Store's numbers for each project, by project id. */
async function fetchStats(
  projects: ProjectType[],
): Promise<Record<number, ProjectStats>> {
  // Start every request before awaiting any, so the extension lookups run in
  // parallel with starredRepos instead of queueing behind it.
  const starredReposRequest = fetchJson<RepositoryType[]>("/starredRepos");
  const extensionRequests = projects.map(({ extensionId }) =>
    extensionId
      ? fetchJson<ExtensionValues>(`/extension?id=${extensionId}`).catch(
          (error: unknown) => {
            console.error("Error fetching extension data:", error);
            return null;
          },
        )
      : Promise.resolve(null),
  );
  const starredRepos = await starredReposRequest;
  const extensions = await Promise.all(extensionRequests);
  return Object.fromEntries(
    projects.map((project, index): [number, ProjectStats] => {
      const repo = starredRepos.find(({ name }) => name === project.ghName);
      const extension = extensions[index];
      const rating = parseFloat(extension?.ratingValue?.toFixed(1) ?? "0");
      return [
        project.id,
        {
          ...(repo && {
            stars: repo.stargazers_count || 0,
            forks: repo.forks_count || 0,
            created_at: repo.created_at || null,
          }),
          ...(extension?.userCount && { users: extension.userCount }),
          ...(rating && { rating }),
        },
      ];
    }),
  );
}

function Main({ classes = "" }: MainProps) {
  const { text, language, formatTextWithLineBreaks } = useLanguage();

  const allProjects: ProjectType[] = useMemo(
    () => [
      {
        id: 8,
        name: "Digitalna Košarica",
        type: text.GENERAL.website,
        description: text.PROJECT.p8_description,
        img: retinaImage("kosarica", 150, 150),
        website: "https://digitalna-kosarica.si/",
        stars: 0,
        forks: 0,
        created_at: "2025-09-03",
      },
      {
        id: 2,
        extensionId: "mndghaafpgiinfecbbbcppppiblmjepk",
        name: "Free Game Claimer",
        ghName: "epic-free-games-claim",
        type: text.PROJECT.t_extension,
        ghUrl: "https://github.com/spin311/epic-free-games-claim",
        description: text.PROJECT.p7_description,
        img: { src: `${IMAGES_URL}/claimer.webp`, width: 128, height: 128 },
        website: "/free-game-claimer",
        download_link:
          "https://chromewebstore.google.com/detail/free-game-claimer-for-ste/mndghaafpgiinfecbbbcppppiblmjepk",
        stars: 0,
        forks: 0,
        users: FREE_GAME_CLAIMER.fallbackUsers,
        rating: 4.9,
        created_at: null,
      },
      {
        id: 1,
        extensionId: "ocmmbfdhomnkljmjkmafegefcgcfkefo",
        name: "Search Automatic Rewards",
        ghName: "MicrosoftRewardsWebsite",
        type: text.PROJECT.t_extension,
        ghUrl: "https://github.com/spin311/MicrosoftRewardsWebsite",
        description: text.PROJECT.p1_description,
        img: retinaImage("microsoft", 150, 150),
        website: "/microsoft-automatic-rewards",
        download_link:
          "https://chromewebstore.google.com/detail/microsoft-automatic-rewar/ocmmbfdhomnkljmjkmafegefcgcfkefo",
        stars: 0,
        forks: 0,
        users: SEARCH_AUTOMATIC_REWARDS.fallbackUsers,
        rating: 4.7,
        created_at: null,
      },
      {
        id: 3,
        extensionId: "mlicfddkgjkeajfgkihplfbgpmbonbao",
        name: "Prolific Studies Notifier",
        ghName: "ProlificAutomaticStudies",
        type: text.PROJECT.t_extension,
        ghUrl: "https://github.com/spin311/ProlificAutomaticStudies",
        description: text.PROJECT.p2_description,
        img: { src: `${IMAGES_URL}/prolific.webp`, width: 128, height: 128 },
        website: "/prolific-studies-notifier",
        download_link:
          "https://chromewebstore.google.com/detail/prolific-studies-notifier/mlicfddkgjkeajfgkihplfbgpmbonbao",
        stars: 0,
        forks: 0,
        users: PROLIFIC_STUDIES_NOTIFIER.fallbackUsers,
        rating: 4.1,
        created_at: null,
      },
      {
        id: 4,
        name: "Gobar",
        ghName: "Gobar",
        type: text.PROJECT.t_mobile,
        ghUrl: "https://github.com/JuiceVodka/Gobar",
        description: text.PROJECT.p3_description,
        img: retinaImage("gobar", 150, 150),
        website: "https://juicevodka.github.io/Gobar/",
        download_link: `${APP_DOWNLOADS}/Gobar.apk`,
        stars: 0,
        forks: 0,
        created_at: null,
      },
      {
        id: 5,
        name: "Survalien",
        ghName: "Survalien-Unity",
        type: text.PROJECT.t_game,
        ghUrl: "https://github.com/gregorkovac/Survalien-Unity",
        description: text.PROJECT.p5_description,
        img: retinaImage("survalien", 150, 120),
        website:
          "https://www.dropbox.com/scl/fi/hdcw6938y4ha3virfb4fo/Survalien%20-%20Predstavitev.mp4?rlkey=xho6lfj4m78doev6sjyvwmda5&e=3&dl=0",
        download_link:
          "https://www.dropbox.com/scl/fo/bo4dqchusf56ah4ipd1oi/h?rlkey=bnqwwi2li1whkc8h3ag53lfpl&e=2&dl=0",
        stars: 0,
        forks: 0,
        created_at: null,
      },
      {
        id: 6,
        name: "KeSi",
        ghName: "KeSi",
        type: text.PROJECT.t_mobile,
        ghUrl: "https://github.com/JuiceVodka/KeSi",
        description: text.PROJECT.p6_description,
        img: retinaImage("kesi", 150, 82),
        website: "https://juicevodka.github.io/KeSi/",
        download_link: `${APP_DOWNLOADS}/KeSi.apk`,
        stars: 0,
        forks: 0,
        created_at: null,
      },
      {
        id: 7,
        name: "ChatGPT prompt engineering",
        ghName: "hiter-inzeniring-diploma",
        type: text.GENERAL.website,
        ghUrl: "https://github.com/spin311/hiter-inzeniring-diploma",
        description: text.PROJECT.p4_description,
        img: retinaImage("prompt", 150, 150),
        website: "https://spin311.github.io/diploma/",
        stars: 0,
        forks: 0,
        created_at: null,
      },
    ],
    [text],
  );

  const [stats, setStats] = useState<Record<number, ProjectStats>>({});
  const [isLoading, setIsLoading] = useState(true);
  // Filled in here, not in the fetch: the prerendered page and a language change need it too
  const projects = allProjects.map((project) =>
    withNumbers({ ...project, ...stats[project.id] }, language),
  );

  useEffect(() => {
    fetchStats(allProjects)
      .then(setStats)
      .catch((error: unknown) => {
        console.error("Error fetching project stars:", error);
      })
      .finally(() => setIsLoading(false));
    // Once: a language change gives new texts, not new projects
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const experiences: ExperienceType[] = [
    {
      title: text.EXPERIENCE.xp1_title,
      company: "Opti Solutions",
      desc: [
        text.EXPERIENCE.xp5_desc1,
        text.EXPERIENCE.xp5_desc2,
        text.EXPERIENCE.xp5_desc3,
      ],
      website: "https://opti-solutions.si/",
      years: `2026 - ${text.EXPERIENCE.present}`,
      logo: `${IMAGES_URL}/opti.webp`,
    },
    {
      title: text.EXPERIENCE.xp4_title,
      company: "Sportradar",
      desc: [
        text.EXPERIENCE.xp4_desc1,
        text.EXPERIENCE.xp4_desc2,
        text.EXPERIENCE.xp4_desc3,
      ],
      website: "https://sportradar.com/",
      years: `2025 - 2026`,
      logo: `${IMAGES_URL}/sportradar.webp`,
    },
    {
      title: text.EXPERIENCE.xp1_title,
      company: "Nightwatch, Formaviva",
      desc: [
        text.EXPERIENCE.xp2_desc1,
        text.EXPERIENCE.xp2_desc2,
        text.EXPERIENCE.xp2_desc3,
      ],
      website: "https://nightwatch.io/",
      years: `2024 - 2025`,
      logo: `${IMAGES_URL}/nightwatch.webp`,
    },
    {
      title: text.EXPERIENCE.xp1_title,
      company: "Ixtlan Team",
      desc: [
        text.EXPERIENCE.xp1_desc1,
        text.EXPERIENCE.xp1_desc2,
        text.EXPERIENCE.xp1_desc3,
      ],
      website: "https://www.ixtlan-team.si/",
      years: "2023 - 2024",
      logo: `${IMAGES_URL}/ix.webp`,
    },
    {
      title: text.EXPERIENCE.xp3_title,
      company: "Digital School",
      desc: [text.EXPERIENCE.xp3_desc1, text.EXPERIENCE.xp3_desc2],
      website: "https://digitalschool.si/",
      years: `2021 - 2024`,
      logo: `${IMAGES_URL}/ds.webp`,
    },
  ];

  return (
    <main className={`Main ${classes}`}>
      <h2>{text.MAIN.title}</h2>
      <p>{formatTextWithLineBreaks(text.MAIN.description)}</p>
      <hr />
      <div id="experience">
        <h2>{text.EXPERIENCE.title}</h2>
        {experiences.map((xp, index) => (
          <Experience
            key={index}
            title={xp.title}
            company={xp.company}
            desc={xp.desc}
            years={xp.years}
            logo={xp.logo}
            website={xp.website}
          />
        ))}
      </div>
      <hr />
      <div id="projects">
        <h2>{text.PROJECT.title}</h2>
        <div className="projects">
          {projects.map((project) => (
            <div key={project.id}>
              <Project project={project} isLoading={isLoading} />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

export default Main;

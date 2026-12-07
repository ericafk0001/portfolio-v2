export type Project = {
  title: string;
  period: string;
  description: string;
  href: string;
  image: string;
  tags: string[];
  time: string;
};

/**
 * Shared project data used by the homepage's featured list and the dedicated
 * projects page. Keep the tags/time copy here so both views stay in sync.
 */
export const projects: Project[] = [
  {
    title: "Death Note Mod",
    period: "Jan 2025 - Present",
    description: "An interactive Death Note-inspired mod.",
    href: "https://github.com/ericafk0001/Death-Note-1.21.X",
    image: "/images/deathnote.webp",
    tags: ["Java", "Game Mod"],
    time: "Minecraft Mod",
  },
  {
    title: "FTC DECODE Robot",
    period: "October 2025 - February 2026",
    description: "A robot designed for the 25-26 DECODE FIRST Tech Challenge.",
    href: "https://github.com/RoboGriffins8730/FtcRobotController",
    image: "/images/IMG_3656.jpg",
    tags: ["Java", "Robotics", "PIDF Control"],
    time: "Robot",
  },
  {
    title: "PocketDoc",
    period: "April 2026 - April 2026",
    description:
      "An application that allows users to quickly identify injuries and receive first aid instructions.",
    href: "https://github.com/ericafk0001/PocketDoc",
    image: "/images/pocketdoc.png",
    tags: ["AI", "ML", "TensorFlow"],
    time: "Web App",
  },
];

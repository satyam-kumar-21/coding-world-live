export const siteConfig = {
  name: "Coding World",
  shortName: "coding world",
  url: "https://www.codingworld.in",
  founder: "Satyam",
  founderImage: "/images/founder-placeholder.svg",
  contactEmail:
    process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "support.codingworld@gmail.com",
  socialLinks: [
    {
      label: "YouTube",
      handle: "@codingworld_21",
      href: "https://www.youtube.com/@codingworld_21",
    },
    {
      label: "Instagram",
      handle: "@_coding.world",
      href: "https://www.instagram.com/_coding.world/",
    },
  ],
  navigation: [
    { label: "Home", href: "/" },
    { label: "About", href: "/about" },
    { label: "Roadmap", href: "/roadmap" },
    { label: "Notes", href: "/notes" },
    { label: "Courses", href: "/courses" },
    { label: "Contact", href: "/contact" },
  ],
};

export const learningAreas = [
  {
    number: "01",
    title: "Web development",
    description:
      "From the first line of HTML to full-stack applications, understand how the modern web fits together.",
    tags: ["Frontend", "Backend", "Full stack"],
    icon: "code",
    tone: "blue",
  },
  {
    number: "02",
    title: "App development",
    description:
      "Explore the tools, interfaces, and workflows behind thoughtful mobile applications.",
    tags: ["Mobile", "UI", "APIs"],
    icon: "layers",
    tone: "violet",
  },
  {
    number: "03",
    title: "Generative AI",
    description:
      "Build a grounded understanding of AI, then connect it to useful, real-world ideas.",
    tags: ["Python", "ML", "AI"],
    icon: "sparkles",
    tone: "mint",
  },
  {
    number: "04",
    title: "Developer foundations",
    description:
      "Strengthen programming fundamentals, problem-solving, and the habits behind good software.",
    tags: ["JavaScript", "Logic", "Practice"],
    icon: "terminal",
    tone: "amber",
  },
] as const;

export const courseCategories = [
  "Full Stack Web Development",
  "Frontend Development",
  "Backend Development",
  "App Development",
  "Generative AI",
  "Python and Machine Learning",
];

export const homeCourseCategories = [
  "Full Stack Web Development",
  "JavaScript and React",
  "Node.js and Backend Engineering",
  "App Development",
  "Generative AI",
  "Python and Machine Learning",
];

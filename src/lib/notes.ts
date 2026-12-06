export const noteCategories = [
  "All",
  "JavaScript",
  "React and Next.js",
  "Node.js",
  "Full Stack Development",
  "Python",
  "Generative AI",
  "Interview Preparation",
] as const;

export type NoteCategory = (typeof noteCategories)[number];

export type LearningResource = {
  title: string;
  category: Exclude<NoteCategory, "All">;
  description: string;
  status: "In preparation";
  readTime: string;
};

export const learningResources: LearningResource[] = [
  {
    title: "JavaScript, made less mysterious",
    category: "JavaScript",
    description: "A clear foundation in the language that powers the modern web.",
    status: "In preparation",
    readTime: "Study guide",
  },
  {
    title: "Thinking in components",
    category: "React and Next.js",
    description: "Build an intuitive mental model for reusable user interfaces.",
    status: "In preparation",
    readTime: "Field notes",
  },
  {
    title: "The shape of a web request",
    category: "Node.js",
    description: "Follow a request through servers, routes, and APIs.",
    status: "In preparation",
    readTime: "Concept guide",
  },
  {
    title: "From interface to full stack",
    category: "Full Stack Development",
    description: "See how the pieces of a modern application work together.",
    status: "In preparation",
    readTime: "Learning path",
  },
  {
    title: "A first map of machine learning",
    category: "Python",
    description: "An approachable overview of data, models, and useful Python basics.",
    status: "In preparation",
    readTime: "Study guide",
  },
  {
    title: "Getting oriented with generative AI",
    category: "Generative AI",
    description: "Understand the language and building blocks behind generative systems.",
    status: "In preparation",
    readTime: "Concept guide",
  },
  {
    title: "Practice with purpose",
    category: "Interview Preparation",
    description: "A future collection of practical prompts for strengthening fundamentals.",
    status: "In preparation",
    readTime: "Practice set",
  },
];

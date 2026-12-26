export type TeamRole = "Founder" | "Owner" | "Moderator" | "Staff";

export type LocalizedText = {
  bn: string;
  en: string;
};

export type TeamMember = {
  name: string;
  role: TeamRole;
  image?: string;
  email: string;
  whatsapp: string;
  facebook: string;
  introduction?: LocalizedText;
  message?: LocalizedText;
};

export const teamMembers: TeamMember[] = [
  {
    name: "Iftakhar Ahmmed Shovon",
    role: "Founder",
    image: "/images/CSEO_Founder.jpg",
    email: "sshovon708@gmail.com",
    whatsapp: "+880 1315-585665",
    facebook: "https://www.facebook.com/iftakhar.ahmmed.shovon.2025",
    introduction: {
      bn: "ইফতেখার আহমেদ শোভন Core Strike Esports Org.-এর প্রতিষ্ঠাতা। প্রতিষ্ঠানটি Garena Free Fire এবং এর প্রতিযোগিতামূলক কমিউনিটিকে ঘিরে গড়ে উঠেছে।",
      en: "Iftakhar Ahmmed Shovon is the founder of Core Strike Esports Org., an organization built around Garena Free Fire and its competitive community.",
    },
    message: {
      bn: "Core Strike-এ আমাদের লক্ষ্য হলো Free Fire খেলোয়াড় ও দলগুলোর জন্য এমন একটি সুশৃঙ্খল পরিবেশ তৈরি করা, যেখানে তারা প্রতিযোগিতা করতে, একে অপরের সঙ্গে যুক্ত হতে এবং esports-এর মাধ্যমে এগিয়ে যেতে পারে। আমরা বিশ্বাস করি, ন্যায্য খেলা, পারস্পরিক শ্রদ্ধা ও ক্রীড়াসুলভ মনোভাবই একটি শক্তিশালী কমিউনিটি গড়ে তোলে। খেলোয়াড়দের সহযোগিতায় প্রতিটি প্রতিযোগিতাকে আরও ভালো অভিজ্ঞতায় পরিণত করতে চাই।",
      en: "Our goal at Core Strike is to create an organized environment for Free Fire players and teams—one where they can compete, connect with one another, and grow through esports. We believe fair play, mutual respect, and sportsmanship are what make a strong community. With our players’ support, we want to make every competition a better experience.",
    },
  },
  {
    name: "Tanvir Rana",
    role: "Owner",
    image: "/Images/CESO_Owner.png",
    email: "tanvirranamt9911@gmail.com",
    whatsapp: "+880 1516-577627",
    facebook: "https://www.facebook.com/tanvir.rana.mt",
    introduction: {
      bn: "তানভীর রানা Core Strike Esports Org.-এর স্বত্বাধিকারী। তিনি প্রতিষ্ঠানটির উন্নয়নে দিকনির্দেশনা দেন এবং এর প্রতিযোগিতামূলক কমিউনিটিকে সহায়তা করেন।",
      en: "Tanvir Rana is the owner of Core Strike Esports Org. He guides the organization’s development and supports its competitive community.",
    },
    message: {
      bn: "স্বত্বাধিকারী হিসেবে আমার লক্ষ্য, Core Strike যেন Free Fire খেলোয়াড় ও দলগুলোর জন্য একটি বিশ্বস্ত প্ল্যাটফর্ম হিসেবে এগিয়ে যায়। সুশৃঙ্খল প্রতিযোগিতা, পারস্পরিক শ্রদ্ধাপূর্ণ পরিবেশ ও esports-এর প্রতি অভিন্ন ভালোবাসার মাধ্যমে আমরা সবাইকে একত্র করতে চাই। আমাদের কমিউনিটির আস্থা ও অংশগ্রহণ—আমরা যা কিছু গড়ে তুলি, তার কেন্দ্রেই থাকবে।",
      en: "As the owner, my goal is for Core Strike to grow into a trusted platform for Free Fire players and teams. Through organized competitions, a respectful environment, and our shared love of esports, we aim to bring everyone together. Our community’s trust and participation will remain at the heart of everything we build.",
    },
  },
];

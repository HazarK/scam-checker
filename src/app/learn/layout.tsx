import type { Metadata } from "next";
import "./learn.css";

export const metadata: Metadata = {
  title: "Learn to spot scams · CheckFirst",
  description: "Short lessons and a 'Spot the fake' quiz to recognise common scams.",
};

export default function LearnLayout({ children }: { children: React.ReactNode }) {
  return children;
}

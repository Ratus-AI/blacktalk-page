import "./globals.css";
import "./mobile.css";
import "./site.css";

export const metadata = {
  title: "互联网牛马黑话大挑战",
  description: "十道职场黑话题，三档陷阱难度。判断任务的优先级，赢下转正挑战。",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#eef0ff",
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
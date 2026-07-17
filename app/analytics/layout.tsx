export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative left-1/2 -my-8 -ml-[50vw] flex h-[calc(100vh-4.5rem)] w-screen overflow-hidden">
      {children}
    </div>
  );
}

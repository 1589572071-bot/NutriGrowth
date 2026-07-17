/** 突破根 layout max-w-7xl，工作台类页面占满视口宽 */
export function FullWidthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative left-1/2 -my-8 -ml-[50vw] flex h-[calc(100vh-4.5rem)] w-screen max-w-none overflow-hidden">
      {children}
    </div>
  );
}

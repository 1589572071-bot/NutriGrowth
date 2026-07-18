/** 工作台占满 main 剩余区域，内容在内部滚动 */
export function FullWidthShell({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">{children}</div>;
}

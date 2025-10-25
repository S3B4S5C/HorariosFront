'use client';
import Sidebar from './Sidebar';

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-fluid">
      <div className="row">
        <Sidebar />
        <main className="col p-4">{children}</main>
      </div>
    </div>
  );
}
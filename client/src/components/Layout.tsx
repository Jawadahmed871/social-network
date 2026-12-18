import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import RightColumn from "./RightColumn";
import { MobileTabBar, Sidebar } from "./Sidebar";

export default function Layout() {
  return (
    <>
      <Navbar />
      <div className="mx-auto grid max-w-7xl gap-5 px-4 pb-24 pt-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:pb-8 xl:grid-cols-[220px_minmax(0,1fr)_300px]">
        <Sidebar />
        <main id="main" className="min-w-0">
          <Outlet />
        </main>
        <RightColumn />
      </div>
      <MobileTabBar />
    </>
  );
}

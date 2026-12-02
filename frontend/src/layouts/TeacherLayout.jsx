import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

export const TeacherLayout = () => {
  return (
    <div className="app-layout">
      {/* Clean Fixed-Width Left Sidebar */}
      <Sidebar />

      {/* Main Wrapper with Top Navigation & Content */}
      <div className="main-wrapper">
        <Navbar showTeacherLinks={true} />
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default TeacherLayout;

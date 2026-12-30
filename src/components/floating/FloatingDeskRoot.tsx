import React from 'react';
import FloatingWorkDesk from './FloatingWorkDesk';
import NotificationPopup from './NotificationPopup';

export default function FloatingDeskRoot() {
  const isNotification = window.location.hash === '#floating-notification';
  return isNotification ? <NotificationPopup /> : <FloatingWorkDesk />;
}

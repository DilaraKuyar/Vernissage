import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import NotificationBell from '../components/social/NotificationBell.jsx';

vi.mock('../api/notifications.js', () => ({
  listNotifications: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
}));

import { listNotifications, markAllNotificationsRead } from '../api/notifications.js';

describe('NotificationBell', () => {
  it('shows unread count, opens dropdown, and marks all notifications as read', async () => {
    const sample = {
      unreadCount: 2,
      items: [
        {
          _id: 'n1',
          type: 'follow',
          read: false,
          createdAt: '2026-12-20T08:00:00Z',
          text: 'miray started following you',
          excerpt: '',
          link: '/curators/miray',
          actor: { _id: 'u2', username: 'miray', avatarUrl: null },
        },
        {
          _id: 'n2',
          type: 'private_invite',
          read: false,
          createdAt: '2026-12-20T07:00:00Z',
          text: 'miray invited you to the private exhibition “Secret Salon”',
          excerpt: '',
          link: '/exhibitions/ex3',
          actor: { _id: 'u2', username: 'miray', avatarUrl: null },
        },
      ],
    };

    listNotifications.mockResolvedValue(sample);
    markAllNotificationsRead.mockResolvedValueOnce({ unreadCount: 0 });

    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>
    );

    const bell = await screen.findByRole('button', { name: 'Notifications (2 unread)' });
    fireEvent.click(bell);

    expect(await screen.findByText('miray started following you')).toBeInTheDocument();
    expect(
      screen.getByText('miray invited you to the private exhibition “Secret Salon”')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    await waitFor(() => expect(markAllNotificationsRead).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument()
    );
  });
});

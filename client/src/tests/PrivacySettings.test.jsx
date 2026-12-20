import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  DeactivateAccount,
  NotificationPreferencesForm,
  PrivacySettingsForm,
} from '../components/settings/PrivacyAndNotificationSettings.jsx';

vi.mock('../api/users.js', () => ({
  updateSettings: vi.fn(),
  deactivateAccount: vi.fn(),
}));

import { deactivateAccount, updateSettings } from '../api/users.js';

describe('Privacy & Notification Settings forms', () => {
  it('saves updated privacy and interaction settings', async () => {
    const updatedUser = {
      username: 'dilara',
      settings: {
        profileVisibility: 'followers',
        defaultExhibitionVisibility: 'unlisted',
        defaultCollectionVisibility: 'public',
        allowFollows: false,
        showFollowLists: false,
        allowComments: 'followers',
      },
    };
    updateSettings.mockResolvedValueOnce(updatedUser);
    const onSaved = vi.fn();

    render(<PrivacySettingsForm user={{ username: 'dilara' }} onSaved={onSaved} />);

    fireEvent.click(screen.getByLabelText(/Followers only.*Only people who follow you see/i));
    fireEvent.click(screen.getByLabelText(/Allow others to follow me/i));
    fireEvent.click(screen.getByRole('button', { name: 'Save privacy settings' }));

    await waitFor(() =>
      expect(updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          profileVisibility: 'followers',
          allowFollows: false,
        })
      )
    );
    expect(onSaved).toHaveBeenCalledWith(updatedUser);
  });

  it('saves notification preference toggles', async () => {
    updateSettings.mockResolvedValueOnce({ username: 'dilara', settings: {} });
    const onSaved = vi.fn();

    render(<NotificationPreferencesForm user={{ username: 'dilara' }} onSaved={onSaved} />);

    fireEvent.click(screen.getByLabelText(/New followers/i));
    fireEvent.click(screen.getByRole('button', { name: 'Save notification preferences' }));

    await waitFor(() =>
      expect(updateSettings).toHaveBeenCalledWith({
        notifications: expect.objectContaining({ follow: false, comment: true }),
      })
    );
    expect(onSaved).toHaveBeenCalled();
  });

  it('requires password and calls deactivateAccount in modal', async () => {
    deactivateAccount.mockResolvedValueOnce(undefined);
    const onDeactivated = vi.fn();

    render(<DeactivateAccount onDeactivated={onDeactivated} />);

    fireEvent.click(screen.getByRole('button', { name: 'Deactivate account' }));
    fireEvent.change(screen.getByLabelText('Your password'), {
      target: { value: 'Secret123!' },
    });
    const buttons = screen.getAllByRole('button', { name: 'Deactivate account' });
    fireEvent.click(buttons[buttons.length - 1]);

    await waitFor(() => expect(deactivateAccount).toHaveBeenCalledWith({ password: 'Secret123!' }));
    expect(onDeactivated).toHaveBeenCalled();
  });
});

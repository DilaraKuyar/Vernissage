import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ExhibitionAccessPanel, {
  buildInviteUrl,
} from '../components/exhibitions/ExhibitionAccessPanel.jsx';
import { emptyEditor, fromExhibition, toPayload } from '../utils/editorState.js';

vi.mock('../api/exhibitions.js', () => ({
  generateInviteLink: vi.fn(),
  revokeInviteLink: vi.fn(),
  inviteUserToExhibition: vi.fn(),
  removeInvitedUser: vi.fn(),
}));

import {
  generateInviteLink,
  inviteUserToExhibition,
  removeInvitedUser,
  revokeInviteLink,
} from '../api/exhibitions.js';

describe('editorState visibility', () => {
  it('defaults to public and preserves visibility in toPayload / fromExhibition', () => {
    const fresh = emptyEditor();
    expect(fresh.visibility).toBe('public');
    expect(toPayload(fresh).visibility).toBe('public');

    const loaded = fromExhibition({
      title: 'Private Salon',
      description: '',
      roomTheme: 'dark',
      visibility: 'private',
      coverMetObjectId: null,
      items: [],
    });
    expect(loaded.visibility).toBe('private');
    expect(toPayload(loaded).visibility).toBe('private');
  });
});

describe('ExhibitionAccessPanel', () => {
  it('renders nothing for public exhibitions', () => {
    const { container } = render(
      <ExhibitionAccessPanel exhibitionId="ex1" visibility="public" status="published" />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shows invite link controls and lets owner copy and revoke link for unlisted exhibitions', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    revokeInviteLink.mockResolvedValueOnce({ inviteToken: null });
    const onTokenChange = vi.fn();

    render(
      <ExhibitionAccessPanel
        exhibitionId="ex1"
        visibility="unlisted"
        status="published"
        inviteToken="tok-abc"
        onInviteTokenChange={onTokenChange}
      />
    );

    const expectedUrl = buildInviteUrl('ex1', 'tok-abc');
    expect(screen.getByRole('textbox', { name: 'Secret invite link' })).toHaveValue(expectedUrl);

    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expectedUrl));

    fireEvent.click(screen.getByRole('button', { name: 'Revoke link' }));
    await waitFor(() => expect(revokeInviteLink).toHaveBeenCalledWith('ex1'));
    expect(onTokenChange).toHaveBeenCalledWith(null);
  });

  it('lets owner create a link when none is active', async () => {
    generateInviteLink.mockResolvedValueOnce({ inviteToken: 'tok-new' });
    const onTokenChange = vi.fn();

    render(
      <ExhibitionAccessPanel
        exhibitionId="ex1"
        visibility="unlisted"
        status="published"
        inviteToken={null}
        onInviteTokenChange={onTokenChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Create invite link' }));
    await waitFor(() => expect(generateInviteLink).toHaveBeenCalledWith('ex1'));
    expect(onTokenChange).toHaveBeenCalledWith('tok-new');
  });

  it('lets owner invite and remove users on private exhibitions', async () => {
    inviteUserToExhibition.mockResolvedValueOnce({
      invitedUsers: [{ _id: 'u2', username: 'ada', avatarUrl: null }],
    });
    removeInvitedUser.mockResolvedValueOnce({ invitedUsers: [] });
    const onUsersChange = vi.fn();

    const { rerender } = render(
      <ExhibitionAccessPanel
        exhibitionId="ex2"
        visibility="private"
        status="published"
        invitedUsers={[]}
        onInvitedUsersChange={onUsersChange}
      />
    );

    fireEvent.change(screen.getByPlaceholderText('Username or email address'), {
      target: { value: 'ada' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send invite' }));

    await waitFor(() => expect(inviteUserToExhibition).toHaveBeenCalledWith('ex2', 'ada'));
    expect(onUsersChange).toHaveBeenCalledWith([{ _id: 'u2', username: 'ada', avatarUrl: null }]);

    rerender(
      <ExhibitionAccessPanel
        exhibitionId="ex2"
        visibility="private"
        status="published"
        invitedUsers={[{ _id: 'u2', username: 'ada', avatarUrl: null }]}
        onInvitedUsersChange={onUsersChange}
      />
    );

    expect(screen.getByText('ada')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(removeInvitedUser).toHaveBeenCalledWith('ex2', 'u2'));
    expect(onUsersChange).toHaveBeenCalledWith([]);
  });
});

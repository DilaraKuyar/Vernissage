import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import FollowButton from '../components/social/FollowButton.jsx';

vi.mock('../hooks/useAuth.js', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../api/curators.js', () => ({
  followCurator: vi.fn(),
  unfollowCurator: vi.fn(),
}));

import { followCurator, unfollowCurator } from '../api/curators.js';
import { useAuth } from '../hooks/useAuth.js';

describe('FollowButton', () => {
  it('hides itself on the logged-in user own profile', () => {
    useAuth.mockReturnValue({ user: { _id: 'u1', username: 'dilara' } });
    const { container } = render(
      <MemoryRouter>
        <FollowButton username="dilara" isFollowing={false} />
      </MemoryRouter>
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('calls followCurator and unfollowCurator and notifies parent', async () => {
    useAuth.mockReturnValue({ user: { _id: 'u1', username: 'dilara' } });
    followCurator.mockResolvedValueOnce({ following: true, followersCount: 5 });
    unfollowCurator.mockResolvedValueOnce({ following: false, followersCount: 4 });
    const onChange = vi.fn();

    const { rerender } = render(
      <MemoryRouter>
        <FollowButton username="miray" isFollowing={false} onChange={onChange} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Follow' }));
    await waitFor(() => expect(followCurator).toHaveBeenCalledWith('miray'));
    expect(onChange).toHaveBeenCalledWith(true, 5);

    rerender(
      <MemoryRouter>
        <FollowButton username="miray" isFollowing onChange={onChange} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Following' }));
    await waitFor(() => expect(unfollowCurator).toHaveBeenCalledWith('miray'));
    expect(onChange).toHaveBeenCalledWith(false, 4);
  });
});

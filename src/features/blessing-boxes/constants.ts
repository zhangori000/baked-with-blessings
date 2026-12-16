export const BLESSING_BOXES_ADMIN_VIEW_PATH = '/blessing-boxes'
export const BLESSING_BOXES_ADMIN_HREF = `/admin${BLESSING_BOXES_ADMIN_VIEW_PATH}` as const
export const BLESSING_BOX_DELIVERIES_ADMIN_HREF =
  '/admin/collections/blessing-box-deliveries' as const

export const BOX_VOTE_OTHER_MAX_LENGTH = 80

/**
 * Who the next Blessing Boxes could go to, in the order the ballot shows them.
 * Votes are saved by `id`, so keep an id the same once people have voted for it.
 */
export const boxVoteChoices = [
  { id: 'senior-living', label: 'Caregivers in senior living' },
  { id: 'hospital-staff', label: 'Nurses and hospital staff' },
  { id: 'veterans', label: 'Veterans' },
  { detail: 'Police, fire, EMTs', id: 'first-responders', label: 'First responders' },
  {
    detail: 'E.g., group homes and nonprofits',
    id: 'disability-centers',
    label: 'Adults with disabilities',
  },
  { detail: 'Food shelves', id: 'food-shelves', label: 'Families facing hunger' },
  { id: 'homeless-shelters', label: 'People experiencing homelessness' },
  { id: 'school-staff', label: 'Teachers and school staff' },
  { id: 'other', label: 'Other' },
] as const

export type BoxVoteChoiceID = (typeof boxVoteChoices)[number]['id']

export type BoxVote = { choice: BoxVoteChoiceID; other: string | null }

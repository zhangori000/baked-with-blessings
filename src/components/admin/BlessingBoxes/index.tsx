import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import type { AdminViewServerProps } from 'payload'
import { redirect } from 'next/navigation'
import React from 'react'

import { isAdminUser } from '@/access/utilities'
import { BLESSING_BOX_DELIVERIES_ADMIN_HREF } from '@/features/blessing-boxes/constants'
import { countBoxes, loadBoxDeliveries, summarizeBoxVotes } from '@/features/blessing-boxes/service'
import { blessingBoxDeliveriesHref, blessingBoxesHref } from '@/utilities/routes'

import { CopyEmailsButton } from '../BringBackRequests/CopyEmailsButton'
import styles from '../BringBackRequests/index.module.css'

export const BlessingBoxesView = async (props: AdminViewServerProps) => {
  const { initPageResult, params, searchParams } = props
  const { locale, permissions, req, visibleEntities } = initPageResult

  if (!req.user || !isAdminUser(req.user)) {
    redirect('/admin/login')
  }

  const [votes, { totalBoxes }] = await Promise.all([
    summarizeBoxVotes(req.payload),
    loadBoxDeliveries(req.payload),
  ])

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={req.user ?? undefined}
      visibleEntities={{
        collections: visibleEntities?.collections,
        globals: visibleEntities?.globals,
      }}
    >
      <Gutter className={styles.gutter}>
        <div className={styles.page}>
          <header className={styles.header}>
            <h1 className={styles.title}>Blessing Boxes</h1>
            <p className={styles.subtitle}>
              Votes from <a href={blessingBoxesHref}>the voting page</a>, the one the QR code opens.
              Each phone counts once a month. Voting again changes the first vote.
            </p>
          </header>

          <p className={styles.total}>
            {votes.total} {votes.total === 1 ? 'vote' : 'votes'}
          </p>
          <ol className={styles.list}>
            {votes.choices.map((choice) => (
              <li className={styles.row} key={choice.id}>
                <div className={styles.rowMain}>
                  <span className={styles.flavor}>{choice.label}</span>
                  <span className={styles.count}>{choice.count}</span>
                </div>
                {choice.id === 'other' && votes.otherAnswers.length > 0 ? (
                  <p className={styles.meta}>They wrote: {votes.otherAnswers.join(' · ')}</p>
                ) : null}
              </li>
            ))}
          </ol>

          <section className={styles.emails}>
            <p className={styles.total}>
              {votes.emails.length === 0
                ? 'No one has left an email yet.'
                : `${votes.emails.length} ${votes.emails.length === 1 ? 'person wants' : 'people want'} an email about where the boxes went`}
            </p>
            {votes.emails.length > 0 ? (
              <details>
                <summary>Show emails</summary>
                <p className={styles.emailList}>{votes.emails.join(', ')}</p>
                <CopyEmailsButton emails={votes.emails} />
              </details>
            ) : null}
          </section>

          <section className={styles.header}>
            <p className={styles.total}>Where boxes went: {countBoxes(totalBoxes)} so far</p>
            <p className={styles.subtitle}>
              <a href={`${BLESSING_BOX_DELIVERIES_ADMIN_HREF}/create`}>Add a drop-off</a> ·{' '}
              <a href={BLESSING_BOX_DELIVERIES_ADMIN_HREF}>See or fix past ones</a> ·{' '}
              <a href={blessingBoxDeliveriesHref}>Open the public page</a>
            </p>
          </section>
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}

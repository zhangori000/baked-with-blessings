import type { CookieInfoRichText } from '@/features/products/cookieDisplayData'

type InfoTextNode = {
  format?: number
  text?: string
  type?: string
}

type InfoElementNode = {
  children?: InfoTextNode[]
  tag?: string
  type?: string
}

const isInfoTextNode = (node: unknown): node is InfoTextNode =>
  Boolean(node && typeof node === 'object' && (node as InfoTextNode).type === 'text')

const isInfoElementNode = (node: unknown): node is InfoElementNode =>
  Boolean(node && typeof node === 'object' && 'type' in node)

const renderInfoTextNodes = (nodes: InfoTextNode[] | undefined) =>
  nodes?.map((node, index) => {
    if (!isInfoTextNode(node) || !node.text) {
      return null
    }

    return node.format && (node.format & 1) === 1 ? (
      <strong key={`${node.text}-${index}`}>{node.text}</strong>
    ) : (
      <span key={`${node.text}-${index}`}>{node.text}</span>
    )
  }) ?? null

export function CookieInfoProse({ data }: { data: CookieInfoRichText }) {
  const nodes = data.root?.children ?? []

  return (
    <>
      {nodes.map((node, index) => {
        if (!isInfoElementNode(node)) {
          return null
        }

        if (node.type === 'heading') {
          return <h4 key={index}>{renderInfoTextNodes(node.children)}</h4>
        }

        return <p key={index}>{renderInfoTextNodes(node.children)}</p>
      })}
    </>
  )
}

type CookieInfoNoteProps = {
  allergens?: string[]
  body: CookieInfoRichText
  className?: string
}

const paragraphPlainText = (node: InfoElementNode) =>
  (node.children ?? [])
    .filter(isInfoTextNode)
    .map((child) => child.text ?? '')
    .join('')
    .trim()

export function CookieNameNote({
  body,
  sizeLabel,
}: {
  body: CookieInfoRichText
  sizeLabel?: string | null
}) {
  const note = (body.root?.children ?? [])
    .filter(isInfoElementNode)
    .map(paragraphPlainText)
    .filter((text) => text && !/^texture:/i.test(text) && !/^best served warm/i.test(text))
    .map((text) => text.replace(/^allergy:\s*/i, ''))
    .join(' ')

  return (
    <p className="cookieNameNote">
      {note}
      {sizeLabel ? ` ${sizeLabel} size.` : null}
    </p>
  )
}

/** True when one sentence of the note starts with "Contains" and names every allergen. */
const listsAllergens = (body: CookieInfoRichText, allergens: string[]) =>
  (body.root?.children ?? []).filter(isInfoElementNode).some((node) => {
    const sentences = paragraphPlainText(node).split(/[.\n]/)
    return sentences.some((sentence) => {
      const words = sentence.trim().toLowerCase()
      return (
        /^contains\b/.test(words) &&
        allergens.every((allergen) => words.includes(allergen.toLowerCase()))
      )
    })
  })

export function CookieInfoNote({ allergens, body, className }: CookieInfoNoteProps) {
  return (
    <div className={className ? `cookieInfoNote ${className}` : 'cookieInfoNote'}>
      <CookieInfoProse data={body} />
      {allergens && allergens.length > 0 && !listsAllergens(body, allergens) ? (
        <p className="cookieInfoNoteAllergens">
          <strong>Contains:</strong> {allergens.join(', ')}.
        </p>
      ) : null}
    </div>
  )
}

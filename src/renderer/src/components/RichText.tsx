import { Fragment } from 'react'
import { parseBlocks, parseInline, type InlineNode } from '@shared/markdown'
import styles from './RichText.module.css'

/**
 * Markdown as React elements (plan E19d); never HTML. Modes:
 * - `inline`: one line (task title), without <a>: the row is a button;
 * - `preview`: first visible line of a description, without a block wrapper;
 * - `block`: description and comments, with links (opened outside by the
 *   main process: http, https and mailto only);
 * - `plain`: the text as it is.
 */
export function RichText({
  text,
  mode,
  className
}: {
  text: string
  mode: 'inline' | 'block' | 'plain' | 'preview'
  className?: string
}): React.JSX.Element {
  if (mode === 'plain') return <span className={className}>{text}</span>
  if (mode === 'preview') {
    const first = parseBlocks(text)[0]
    if (!first || first.type === 'codeBlock') return <span className={className}>{first?.text || text}</span>
    const nodes = first.type === 'list' ? first.items[0] : first.children
    return <span className={className}>{renderInline(nodes, false)}</span>
  }
  if (mode === 'inline') return <span className={className}>{renderInline(parseInline(text), false)}</span>
  return (
    <div className={className ?? styles.block}>
      {parseBlocks(text).map((block, index) => {
        switch (block.type) {
          case 'heading':
            return block.level === 1 ? (
              <h3 key={index} className={styles.h1}>
                {renderInline(block.children, true)}
              </h3>
            ) : (
              <h4 key={index} className={styles.h2}>
                {renderInline(block.children, true)}
              </h4>
            )
          case 'quote':
            return (
              <blockquote key={index} className={styles.quote}>
                {renderInline(block.children, true)}
              </blockquote>
            )
          case 'list': {
            const List = block.ordered ? 'ol' : 'ul'
            return (
              <List key={index} className={styles.list}>
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>{renderInline(item, true)}</li>
                ))}
              </List>
            )
          }
          case 'codeBlock':
            return (
              <pre key={index} className={styles.pre}>
                <code>{block.text}</code>
              </pre>
            )
          default:
            return (
              <p key={index} className={styles.paragraph}>
                {renderInline(block.children, true)}
              </p>
            )
        }
      })}
    </div>
  )
}

function renderInline(nodes: InlineNode[], links: boolean): React.ReactNode {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'text':
        return <Fragment key={index}>{node.text}</Fragment>
      case 'break':
        return <br key={index} />
      case 'bold':
        return <strong key={index}>{renderInline(node.children, links)}</strong>
      case 'italic':
        return <em key={index}>{renderInline(node.children, links)}</em>
      case 'strike':
        return <s key={index}>{renderInline(node.children, links)}</s>
      case 'code':
        return (
          <code key={index} className={styles.code}>
            {node.text}
          </code>
        )
      case 'link':
        return links ? (
          // The main process opens it outside the app (secureWindow).
          <a key={index} href={node.href} target="_blank" rel="noreferrer" className={styles.link}>
            {renderInline(node.children, false)}
          </a>
        ) : (
          <span key={index} className={styles.linkText}>
            {renderInline(node.children, false)}
          </span>
        )
    }
  })
}

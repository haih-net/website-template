import { MarkdownStyled } from 'app/Custom/components/Markdown/styles'
import { styled } from '@linaria/react'

export const MessageStyled = styled.div`
  max-width: 85%;
  padding: 14px 18px;
  border-radius: 20px;
  font-size: 0.9375rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
  align-self: flex-start;
  background: #ffffff;
  color: #1f2937;
  border-bottom-left-radius: 6px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  &[data-error='true'] {
    background: #fef3f2;
    border: 1px solid #fecdca;
    box-shadow: none;
  }

  ${MarkdownStyled} img {
    max-width: min(100%, 420px);
    max-height: 420px;
    width: auto;
    height: auto;
    object-fit: contain;
  }

  &[data-user='true'] {
    align-self: flex-end;
    background: #3b82f6;
    color: #fff;
    border-bottom-right-radius: 6px;
    border-bottom-left-radius: 20px;
    box-shadow: 0 2px 8px rgba(59, 130, 246, 0.25);
    ${MarkdownStyled} {
      a {
        color: inherit;
      }

      code,
      kbd {
        color: #f8fafc;
        background: #1e3a8a;
        border-color: rgba(255, 255, 255, 0.3);
      }

      pre {
        color: #f8fafc;
        background: #0f172a;
        border-color: #475569;
      }

      pre code {
        color: inherit;
        background: transparent;
      }

      /* Light syntax colors on the user's dark code surface. */
      pre {
        .token {
          color: inherit;
        }

        .token.comment,
        .token.prolog,
        .token.doctype,
        .token.cdata {
          color: #94a3b8;
        }

        .token.punctuation {
          color: #e2e8f0;
        }

        .token.property,
        .token.tag,
        .token.boolean,
        .token.number,
        .token.constant,
        .token.symbol,
        .token.deleted {
          color: #93c5fd;
        }

        .token.selector,
        .token.attr-name,
        .token.string,
        .token.char,
        .token.builtin,
        .token.inserted {
          color: #86efac;
        }

        .token.operator,
        .token.entity,
        .token.url,
        .language-css .token.string,
        .style .token.string,
        .token.atrule,
        .token.attr-value,
        .token.keyword {
          color: #fda4af;
        }

        .token.function,
        .token.class-name {
          color: #c4b5fd;
        }

        .token.regex,
        .token.important,
        .token.variable {
          color: #fde68a;
        }
      }
    }
  }
`

export const ErrorBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`

export const ErrorTitle = styled.strong`
  font-size: 0.875rem;
  font-weight: 600;
  color: #b42318;
`

export const ErrorText = styled.p`
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.5;
  color: #7a271a;
  overflow-wrap: anywhere;
`

export const ErrorMeta = styled.dl`
  margin: 2px 0 0;
  display: grid;
  gap: 2px;
  font-size: 0.75rem;
`

export const ErrorMetaRow = styled.div`
  display: flex;
  gap: 6px;

  dt {
    flex: 0 0 auto;
    color: #98a2b3;
  }

  dd {
    margin: 0;
    color: #667085;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    overflow-wrap: anywhere;
  }
`

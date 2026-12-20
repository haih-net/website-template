import { styled } from '@linaria/react'

export const PaginationStyled = styled.nav`
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 20px;
  margin-top: 32px;
  a,
  button {
    padding: 10px 16px;
    border: 1px solid #d4ddd4;
    border-radius: 8px;
    background: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
`

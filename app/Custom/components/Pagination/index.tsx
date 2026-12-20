import type * as React from 'react'
import { useCallback } from 'react'
import { Link, useLocation } from 'react-router'
import { PaginationStyled } from './styles'

/**
 * Пагинатор каталога/списков.
 *
 * По умолчанию страницы — ссылки с параметром в URL (SSR-навигация).
 * Если передан `onPageChange`, страницы переключаются состоянием компонента:
 * это нужно для выдач, которые живут без URL (например, живой поиск).
 */
export const Pagination: React.FC<{
  currentPage: number
  totalPages: number
  pageParam?: string
  onPageChange?: (page: number) => void
}> = ({ currentPage, totalPages, pageParam = 'page', onPageChange }) => {
  const { pathname, search } = useLocation()
  const handlePageClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      onPageChange?.(Number(event.currentTarget.dataset.page))
    },
    [onPageChange],
  )

  const pageLink = (page: number): string => {
    const params = new URLSearchParams(search)
    if (page === 1) {
      params.delete(pageParam)
    } else {
      params.set(pageParam, String(page))
    }
    return pathname + (params.size ? `?${params}` : '')
  }

  if (totalPages <= 1) {
    return null
  }

  const control = (page: number, label: string, rel: string) =>
    onPageChange ? (
      <button type="button" data-page={page} onClick={handlePageClick}>
        {label}
      </button>
    ) : (
      <Link to={pageLink(page)} rel={rel}>
        {label}
      </Link>
    )

  return (
    <PaginationStyled aria-label="Страницы каталога">
      {currentPage > 1 && control(currentPage - 1, 'Назад', 'prev')}
      <span aria-current="page">
        Страница {currentPage} из {totalPages}
      </span>
      {currentPage < totalPages && control(currentPage + 1, 'Далее', 'next')}
    </PaginationStyled>
  )
}

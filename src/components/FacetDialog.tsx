import { useState } from 'react'
import { UseQueryResult } from '@tanstack/react-query'
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItem, ListItemButton, ListItemText,
  TextField, Typography
} from '@mui/material'

export type FacetType = 'genre' | 'publisher' | 'developer'

interface IFacetDialogProps {
  type: FacetType
  query: UseQueryResult<{ id: number; name: string }[]>
  selected: number
  onSelect: (id: number) => void
  onClose: () => void
}

const batchSize = 50

const FacetDialog = ({ type, query, selected, onSelect, onClose }: IFacetDialogProps) => {
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(batchSize)
  const term = search.trim().toLowerCase()
  const items = query.data ?? []
  const matches = term ? items.filter(item => item.name.toLowerCase().includes(term)) : items

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>All {type}s</DialogTitle>
      <Box sx={{ px: 3, pb: 2 }}>
        <TextField
          label={`Search ${type}s`}
          type="search"
          size="small"
          fullWidth
          autoFocus
          value={search}
          onChange={e => {
            setSearch(e.target.value)
            setLimit(batchSize)
          }}
        />
      </Box>
      <DialogContent dividers>
        {query.isPending && <Typography role="status">Loading {type}s…</Typography>}
        {query.isError && (
          <Alert severity="error" action={<Button color="inherit" onClick={() => query.refetch()}>Retry</Button>}>
            Couldn't load {type}s
          </Alert>
        )}
        {query.isSuccess && matches.length === 0 && (
          <Typography role="status">{items.length ? 'No matches' : `No ${type}s available`}</Typography>
        )}
        <List disablePadding>
          {matches.slice(0, limit).map(item => (
            <ListItem disablePadding key={item.id}>
              <ListItemButton selected={selected === item.id} aria-pressed={selected === item.id} onClick={() => onSelect(item.id)}>
                <ListItemText primary={item.name} sx={{ overflowWrap: 'anywhere' }} />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
        {matches.length > limit && (
          <Button fullWidth onClick={() => setLimit(limit + batchSize)}>Show more</Button>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  )
}

export default FacetDialog

import { createBrowserRouter } from 'react-router'
import { Layout } from './Layout'
import { Home } from './Home'
import { Project } from '../Project'
import { ItemCreate } from '../Project/ItemCreate'
import { ItemDetails } from '../Project/ItemDetails'

// Item create/edit are child routes rendered as modals over the tree, as jira_clone does for
// issue details, so every item has a shareable URL.
export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      {
        path: 'projects/:projectId',
        element: <Project />,
        children: [
          { path: 'items/new', element: <ItemCreate /> },
          { path: 'items/:itemId', element: <ItemDetails /> },
        ],
      },
    ],
  },
])

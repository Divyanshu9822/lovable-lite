import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { AuthState, createAuthSlice } from './slices/authSlice';
import { ProjectState, createProjectSlice } from './slices/projectSlice';
import { ChatState, createChatSlice } from './slices/chatSlice';
import { UIState, createUISlice } from './slices/uiSlice';
import { GenerationState, createGenerationSlice } from './slices/generationSlice';
import { EditorState, createEditorSlice } from './slices/editorSlice';
import { ProjectsState, createProjectsSlice } from './slices/projectsSlice';
import { MultiPageState, createMultiPageSlice } from './slices/multiPageSlice';

export interface AppState extends 
  AuthState, 
  ProjectState, 
  ChatState, 
  UIState, 
  GenerationState, 
  EditorState, 
  ProjectsState,
  MultiPageState {}

export const useAppStore = create<AppState>()(
  devtools(
    (...args) => ({
      ...createAuthSlice(...args),
      ...createProjectSlice(...args),
      ...createChatSlice(...args),
      ...createUISlice(...args),
      ...createGenerationSlice(...args),
      ...createEditorSlice(...args),
      ...createProjectsSlice(...args),
      ...createMultiPageSlice(...args),
    }),
    { name: 'onyx-store' }
  )
);
import { apiClient } from './api';
import type { Folder } from '../types/api';

/** The folders of the bookmarks. The server takes a folder's parent as `parent_id` and answers it as `parentId`. */
export const folderService = {
  async getAll(): Promise<Folder[]> {
    return (await apiClient.get('/folders')).data;
  },

  async create(name: string, parentId: string | null): Promise<Folder> {
    return (await apiClient.post('/folders', { name, parent_id: parentId })).data;
  },

  async rename(id: string, name: string): Promise<Folder> {
    return (await apiClient.put(`/folders/${id}`, { name })).data;
  },

  async move(id: string, parentId: string | null): Promise<Folder> {
    return (await apiClient.patch(`/folders/${id}/move`, { parent_id: parentId })).data;
  },

  /** Its subfolders go with it; the bookmarks in them stay, without a folder. */
  async delete(id: string): Promise<void> {
    await apiClient.delete(`/folders/${id}`);
  },
};

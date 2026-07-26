import fs from "fs";
import path from "path";
import { Octokit } from "@octokit/rest";

const ROOT_DIR = process.cwd();

export async function readJsonData<T>(filePath: string): Promise<T> {
  const localPath = path.join(ROOT_DIR, filePath);

  // If GITHUB_PAT is set, attempt fetching remote source
  const token = process.env.GITHUB_PAT;
  const owner = process.env.REPO_OWNER;
  const repo = process.env.REPO_NAME;

  if (token && token.startsWith("ghp_") && owner && repo) {
    try {
      const octokit = new Octokit({ auth: token });
      const response = await octokit.rest.repos.getContent({
        owner,
        repo,
        path: filePath,
      });

      if (!Array.isArray(response.data) && "content" in response.data) {
        const contentStr = Buffer.from(response.data.content, "base64").toString("utf8");
        return JSON.parse(contentStr) as T;
      }
    } catch (err) {
      console.warn(`[GitHub API Warning] Falling back to local file ${filePath}: ${(err as Error).message}`);
    }
  }

  if (fs.existsSync(localPath)) {
    const raw = fs.readFileSync(localPath, "utf8");
    return JSON.parse(raw) as T;
  }

  throw new Error(`File not found: ${filePath}`);
}

export async function writeJsonData<T>(filePath: string, data: T): Promise<void> {
  const localPath = path.join(ROOT_DIR, filePath);

  // 1. Write locally
  fs.writeFileSync(localPath, JSON.stringify(data, null, 2), "utf8");

  // 2. Sync to GitHub REST API if PAT configured
  const token = process.env.GITHUB_PAT;
  const owner = process.env.REPO_OWNER;
  const repo = process.env.REPO_NAME;

  if (token && token.startsWith("ghp_") && owner && repo) {
    try {
      const octokit = new Octokit({ auth: token });
      let sha: string | undefined;

      try {
        const existing = await octokit.rest.repos.getContent({
          owner,
          repo,
          path: filePath,
        });
        if (!Array.isArray(existing.data)) {
          sha = existing.data.sha;
        }
      } catch (e) {
        // File may not exist remotely yet
      }

      const contentBase64 = Buffer.from(JSON.stringify(data, null, 2)).toString("base64");
      await octokit.rest.repos.createOrUpdateFileContents({
        owner,
        repo,
        path: filePath,
        message: `chore: update ${filePath} via Manager Dashboard`,
        content: contentBase64,
        sha,
      });
    } catch (err) {
      console.warn(`[GitHub API Write Warning] Failed remote sync: ${(err as Error).message}`);
    }
  }
}

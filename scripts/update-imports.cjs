#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Function to recursively find all TypeScript and TSX files
function findTsFiles(dir, files = []) {
  const items = fs.readdirSync(dir);
  
  for (const item of items) {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);
    
    if (stat.isDirectory() && !item.startsWith('.') && item !== 'node_modules') {
      findTsFiles(fullPath, files);
    } else if (item.endsWith('.ts') || item.endsWith('.tsx')) {
      files.push(fullPath);
    }
  }
  
  return files;
}

// Function to update imports in a file
function updateImports(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const srcDir = path.join(__dirname, '..', 'src');
  const relativePath = path.relative(srcDir, filePath);
  const fileDir = path.dirname(relativePath);
  
  // Skip if file is not in src directory
  if (relativePath.startsWith('..')) {
    return false;
  }
  
  let updated = false;
  let newContent = content;
  
  // Pattern to match relative imports
  const relativeImportRegex = /from\s+['"](\.\.[\/\\][^'"]*|\.\/[^'"]*)['"]/g;
  
  newContent = newContent.replace(relativeImportRegex, (match, importPath) => {
    // Skip if already using @ alias
    if (importPath.startsWith('@/')) {
      return match;
    }
    
    // Resolve the absolute path
    const absolutePath = path.resolve(path.dirname(filePath), importPath);
    const relativeToSrc = path.relative(srcDir, absolutePath);
    
    // Convert to @ alias
    const aliasPath = '@/' + relativeToSrc.replace(/\\/g, '/');
    
    // Remove file extensions for TypeScript files
    const cleanAliasPath = aliasPath.replace(/\.(ts|tsx)$/, '');
    
    updated = true;
    return match.replace(importPath, cleanAliasPath);
  });
  
  if (updated) {
    fs.writeFileSync(filePath, newContent, 'utf8');
    console.log(`Updated: ${relativePath}`);
    return true;
  }
  
  return false;
}

// Main execution
function main() {
  const srcDir = path.join(__dirname, '..', 'src');
  const tsFiles = findTsFiles(srcDir);
  
  let updatedCount = 0;
  
  console.log(`Found ${tsFiles.length} TypeScript files to process...`);
  
  for (const file of tsFiles) {
    if (updateImports(file)) {
      updatedCount++;
    }
  }
  
  console.log(`\nCompleted! Updated ${updatedCount} files.`);
}

main();

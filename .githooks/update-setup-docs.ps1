#Requires -Version 5.1
param([string]$RepoRoot = (git rev-parse --show-toplevel 2>$null))
if (-not $RepoRoot) { exit 1 }

function ParseSkillFrontmatter {
    param([string]$FilePath)
    $content = Get-Content $FilePath -Raw
    if ($content -match '(?s)^---\s*\n(.*?)\n---') {
        $parsed = @{ name = ""; description = "" }
        $matches[1] -split '\n' | ForEach-Object {
            if ($_ -match '^\s*name:\s*(.+)$') { $parsed.name = ($matches[1] -replace '^["'']|["'']$').Trim() }
            elseif ($_ -match '^\s*description:\s*(.+)$') { $parsed.description = ($matches[1] -replace '^["'']|["'']$').Trim() }
        }
        return $parsed
    }
    return $null
}

function ExtractSkillDependencies {
    param([string]$FilePath, [string]$SkillName)
    $content = Get-Content $FilePath -Raw
    $dependencies = @()
    
    # Extract the description to scan for skill references
    if ($content -match '(?s)^---\s*\n(.*?)\n---') {
        $frontmatter = $matches[1]
        if ($frontmatter -match 'description:\s*(.+?)(?=\n\w+:|$)') {
            $description = $matches[1] -replace '^["'']|["'']$'
            
            # Find ps-* references in description
            $skillPattern = 'ps-[a-z0-9\-]+'
            $refs = [regex]::Matches($description, $skillPattern)
            foreach ($match in $refs) {
                $ref = $match.Value
                # Avoid adding self-reference
                if ($ref -ne $SkillName) {
                    $dependencies += $ref
                }
            }
        }
    }
    
    # Also scan the body for skill references in code blocks and mentions
    if ($content -match '(?s)---\s*\n.*?\n---\s*\n(.+)') {
        $body = $matches[1]
        $skillPattern = '`(ps-[a-z0-9\-]+)`|(?:use|Use)\s+(?:the\s+)?(ps-[a-z0-9\-]+)'
        $refs = [regex]::Matches($body, $skillPattern)
        foreach ($match in $refs) {
            # Group 1 has backtick refs, group 2 has use-based refs
            $ref = if ($match.Groups[1].Value) { $match.Groups[1].Value } else { $match.Groups[2].Value }
            if ($ref -and $ref -ne $SkillName -and $dependencies -notcontains $ref) {
                $dependencies += $ref
            }
        }
    }
    
    return $dependencies | Select-Object -Unique
}

$skillsDir = Join-Path $RepoRoot "skills"
$localSkills = @()
# Skills live in skills/<group>/<name>/ (or flat in skills/<name>/, group "").
function AddSkill {
    param($Dir, [string]$Group)
    $skillFile = Join-Path $Dir.FullName "SKILL.md"
    $parsed = ParseSkillFrontmatter $skillFile
    if ($parsed -and $parsed.name) {
        $script:localSkills += @{
            name = $parsed.name
            group = $Group
            dependencies = ExtractSkillDependencies $skillFile $parsed.name
        }
    }
}
if (Test-Path $skillsDir) {
    Get-ChildItem -Path $skillsDir -Directory | Sort-Object Name | ForEach-Object {
        if (Test-Path (Join-Path $_.FullName "SKILL.md")) { AddSkill $_ "" }
        else {
            $group = $_.Name
            Get-ChildItem -Path $_.FullName -Directory | Where-Object { Test-Path (Join-Path $_.FullName "SKILL.md") } | ForEach-Object { AddSkill $_ $group }
        }
    }
}

if ($localSkills.Count -eq 0) { exit 0 }

$installLines = @()
$groups = @($localSkills | ForEach-Object { $_.group } | Sort-Object -Unique)

# Per group: one line for the whole group, then one line per skill.
foreach ($group in $groups) {
    $members = @($localSkills | Where-Object { $_.group -eq $group } | Sort-Object name)
    if ($group) {
        $installLines += "# $group"
        $installLines += "skg https://github.com/psm8/ai/tree/main/skills/$group -s `"ps-*`""
    }
    $outside = @()
    foreach ($skill in $members) {
        $installLines += "skg psm8/ai -s $($skill.name)"
        foreach ($dep in $skill.dependencies) {
            $depSkill = $localSkills | Where-Object { $_.name -eq $dep -and $_.group -ne $group }
            if ($depSkill -and $outside -notcontains $dep) { $outside += $dep }
        }
    }
    foreach ($dep in $outside) { $installLines += "skg psm8/ai -s $dep  # (dependency)" }
    $installLines += ""
}

$installSection = "`n#### This Repository`n`nSkills developed in this repository:`n``````bash`n"
$installSection += ($installLines -join "`n")
$installSection += "`n``````"

$setupPath = Join-Path -Path $RepoRoot -ChildPath "docs" | Join-Path -ChildPath "setup.md"
if (Test-Path $setupPath) {
    $content = Get-Content $setupPath -Raw
    $newContent = $null
    if ($content -like "*#### This Repository*") {
        $pattern = "(?s)(\n#### This Repository.*?)(?=#### |\z)"
        if ($content -match $pattern) {
            $newContent = $content -replace $pattern, $installSection
        }
    } else {
        if ($content -like "*## Agents Setup*") {
            $newContent = $content -replace "(## Agents Setup)", ($installSection + "`n`n`$1")
        } else {
            $newContent = $content + $installSection
        }
    }
    if ($newContent -and $newContent -ne $content) {
        $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
        [System.IO.File]::WriteAllText($setupPath, $newContent, $utf8NoBom)
    }
}

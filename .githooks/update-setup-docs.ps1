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
            
            # Find ps-* and rs-* references in description
            $skillPattern = '(?:ps-[a-z0-9\-]+|rs-[a-z0-9\-]+)'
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
        $skillPattern = '`(ps-[a-z0-9\-]+|rs-[a-z0-9\-]+)`|(?:use|Use)\s+(?:the\s+)?(ps-[a-z0-9\-]+|rs-[a-z0-9\-]+)'
        $refs = [regex]::Matches($body, $skillPattern)
        foreach ($match in $refs) {
            # Group 1 has backtick refs, groups 2-3 have use-based refs
            $ref = if ($match.Groups[1].Value) { $match.Groups[1].Value } else { $match.Groups[2].Value -or $match.Groups[3].Value }
            if ($ref -and $ref -ne $SkillName -and $dependencies -notcontains $ref) {
                $dependencies += $ref
            }
        }
    }
    
    return $dependencies | Select-Object -Unique
}

function GetSkillScope {
    param([string]$SkillName)
    if ($SkillName -like "ps-*") {
        return "global"
    } elseif ($SkillName -like "rs-*") {
        return "local"
    }
    return "local"  # default to local for unknown prefixes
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
            scope = GetSkillScope $parsed.name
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
$groups = @($localSkills | Where-Object { $_.scope -eq "global" } | ForEach-Object { $_.group } | Sort-Object -Unique)

# Global (personal) skills: per group, one line for the whole group, then one line per skill.
foreach ($group in $groups) {
    $members = @($localSkills | Where-Object { $_.scope -eq "global" -and $_.group -eq $group } | Sort-Object name)
    if ($group) {
        $installLines += "# Global (Personal) Skills: $group"
        $installLines += "skg https://github.com/psm8/ai/tree/main/skills/$group -s `"ps-*`""
    } else {
        $installLines += "# Global (Personal) Skills"
    }
    $outside = @()
    foreach ($skill in $members) {
        $installLines += "skg psm8/ai -s $($skill.name)"
        foreach ($dep in $skill.dependencies) {
            $depSkill = $localSkills | Where-Object { $_.name -eq $dep -and $_.scope -eq "global" -and $_.group -ne $group }
            if ($depSkill -and $outside -notcontains $dep) { $outside += $dep }
        }
    }
    foreach ($dep in $outside) { $installLines += "skg psm8/ai -s $dep  # (dependency)" }
    $installLines += ""
}

# Local (repo) skills section
$localOnlySkills = @($localSkills | Where-Object { $_.scope -eq "local" } | Sort-Object name)
if ($localOnlySkills.Count -gt 0) {
    $installLines += "# Local (Repository) Skills"
    $installLines += ""
    foreach ($skill in $localOnlySkills) { $installLines += "skl psm8/ai -s $($skill.name)" }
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

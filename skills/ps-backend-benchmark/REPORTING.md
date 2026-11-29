# Reporting

## Shape
1. **One-paragraph answer** to the step-1 question. Lead with the verdict, then the one number that carries it.
2. **Load table:** levels × sides with pass/fail, p99, cores and memory. Express load as multiples of 1× and in the business unit (devices, users, tenants): "10× ≈ N devices".
3. **Why:** the collapse mechanism of the losing side in one or two sentences ("a slow dependency call blocks every client sharing its network thread").
4. **Resilience table:** failure mode × side, giving failures, recovery seconds and collateral damage.
5. **Attribution table** if step 6 ran: optimization, legacy cores, new cores, and share of the saving at each level.
6. **Sizing guide:** the business sizes being asked about (today, 5×, 10×), each with pods, cores and memory, marking which numbers were measured and which are extrapolated.
7. **Caveats:**
   - one node, simulated dependencies;
   - every rig limit and bench artefact;
   - noise (±20%);
   - which absolutes will change in production.

   Trust the ratios and failure behaviour.

## Audience
- **For a PM or business reader:** plain language and no class names. Use an analogy for each mechanism, and state money only from cited public prices or internal figures, labelled as such.
- **For engineers:** add file references, configs and the commands to rerun.
- **Write both** when both audiences exist: an engineering report and a short business case pointing at it.

## Honesty checks before sending
- Each number appears in a row or in a profile file named in the report.
- Each extrapolation is marked as one.
- Each "X can't do Y" is backed by a failing row at its best tuning found, not only at stock settings.
- Today's production load is stated plainly even when it works on legacy; the story is the limits, not "prod is broken".

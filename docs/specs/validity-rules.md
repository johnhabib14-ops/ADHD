# DCAIT-1 Validity Rules

Administration validity flags — not malingering indicators.

## Hard technical invalidation

Mark session technically invalid when:

- Trial data are missing  
- More than 5% of trials have severe onset timing errors (|error| &gt; 50 ms recommended threshold)  
- Application crashes or reloads with corruption  
- Randomization sequence cannot be reconstructed  
- Fewer than 80% of scored trials completed  
- Participant exits full-screen repeatedly (≥3 exits during active testing)  
- Keyboard input unavailable  
- Unrecoverable data corruption  

## Behavioral validity flags (flag only)

- Practice required three attempts (`instruction_comprehension_flag`)  
- Vigilance omissions &gt; 30%  
- Inhibition go omissions &gt; 20%  
- Premature responses &gt; 10%  
- Fewer than 50% of expected responses made  
- More than 95% of all trials receive a response  
- Repeated keypresses on &gt; 10% of trials  
- Focus lost during active testing  
- Too few valid RT trials (&lt; 20 valid responses in a condition)  
- Performance suggests misunderstanding of the condition rule  

Thresholds are provisional quality-control rules.

#!/bin/bash
set -euo pipefail
cd "/c/Users/lenovo/Downloads/Arabic_Judicial_Report_Package_v12"
echo "=== reading 000601 and 000602 bodies ==="
echo "--- 000601 body ---"
awk '/^SRPJ_000601,/{flag=1; print; nextline=NR+1; while(getline nextline_line && nextline_line!~/^SRPJ_/){print nextline_line; nextline=NR+1}; flag=0; next} flag{print}' reports_pj.csv | head -n 30
echo "--- 000602 body ---"
awk '/^SRPJ_000602,/{flag=1; print; nextline=NR+1; while(getline nextline_line && nextline_line!~/^SRPJ_/){print nextline_line; nextline=NR+1}; flag=0; next} flag{print}' reports_pj.csv | head -n 40

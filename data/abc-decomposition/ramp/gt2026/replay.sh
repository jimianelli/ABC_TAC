set -eu
src=${1:?Pass the path to the spmR checkout}
for mode in through natural; do
 mkdir -p "$mode"
 cp ForProjections.dat spm.dat tacpar.dat "$mode/"
 git -C "$src" show 72f18f47b027e85d677a2241cdc39f94671c9725:inst/admb/spm.tpl > "$mode/spm.tpl"
 if [ "$mode" = natural ];then
 sed -i.bak '1224s/ + Ftmp\*F_age//' "$mode/spm.tpl"
 grep -q 'yrfrac(ispp)\*(M_F(ispp) ))' "$mode/spm.tpl"
 fi
 (cd "$mode"; admb spm.tpl > build.log 2>&1; ./spm > run.log 2>&1)
done
